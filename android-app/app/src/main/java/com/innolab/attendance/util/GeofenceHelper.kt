package com.innolab.attendance.util

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import android.os.Build
import androidx.core.content.ContextCompat
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import com.google.android.gms.tasks.CancellationTokenSource
import com.innolab.attendance.model.CapturedCoordinatesResult
import com.innolab.attendance.model.GeoReading
import com.innolab.attendance.model.GeofenceVerificationResult
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withTimeoutOrNull
import java.time.Instant
import java.util.Locale
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.sqrt

object GeofenceHelper {
    const val DEFAULT_RADIUS_METERS = 50
    const val LOW_ACCURACY_THRESHOLD_METERS = 50
    private const val GPS_TIMEOUT_MS = 10_000L

    fun hasLocationPermission(context: Context): Boolean {
        val fine = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_FINE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        val coarse = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_COARSE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        return fine || coarse
    }

    fun isDeviceLocationEnabled(context: Context): Boolean {
        val lm = context.getSystemService(Context.LOCATION_SERVICE) as LocationManager
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            lm.isLocationEnabled
        } else {
            @Suppress("DEPRECATION")
            lm.isProviderEnabled(LocationManager.GPS_PROVIDER) ||
                lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)
        }
    }

    fun isMockLocation(location: Location): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            location.isMock
        } else {
            @Suppress("DEPRECATION")
            location.isFromMockProvider
        }
    }

    fun haversineDistanceMeters(
        lat1: Double,
        lon1: Double,
        lat2: Double,
        lon2: Double,
    ): Double {
        val earthRadiusMeters = 6_371_000.0
        val dLat = Math.toRadians(lat2 - lat1)
        val dLon = Math.toRadians(lon2 - lon1)
        val a = sin(dLat / 2) * sin(dLat / 2) +
            cos(Math.toRadians(lat1)) *
            cos(Math.toRadians(lat2)) *
            sin(dLon / 2) *
            sin(dLon / 2)
        val c = 2 * atan2(sqrt(a), sqrt(1 - a))
        return earthRadiusMeters * c
    }

    @SuppressLint("MissingPermission")
    private suspend fun requestFreshHighAccuracyLocation(context: Context): Location? {
        val client = LocationServices.getFusedLocationProviderClient(context.applicationContext)
        val cts = CancellationTokenSource()
        return try {
            withTimeoutOrNull(GPS_TIMEOUT_MS) {
                client.getCurrentLocation(Priority.PRIORITY_HIGH_ACCURACY, cts.token).await()
            }
        } finally {
            cts.cancel()
        }
    }

    suspend fun verifyStudentGeofence(
        context: Context,
        targetLatitude: Double,
        targetLongitude: Double,
        geofenceRadiusMeters: Int,
    ): GeofenceVerificationResult {
        val radius = if (geofenceRadiusMeters > 0) geofenceRadiusMeters else DEFAULT_RADIUS_METERS

        if (!hasLocationPermission(context)) {
            return GeofenceVerificationResult(
                allowed = false,
                message = "Location permission is required. Please allow Precise GPS access and try again."
            )
        }
        if (!isDeviceLocationEnabled(context)) {
            return GeofenceVerificationResult(
                allowed = false,
                message = "Device Location / GPS is turned off. Please enable Location in Android settings and retry."
            )
        }

        val location = try {
            requestFreshHighAccuracyLocation(context)
        } catch (err: Exception) {
            return GeofenceVerificationResult(
                allowed = false,
                message = "Unable to read GPS location: ${err.localizedMessage ?: "try again"}"
            )
        }

        if (location == null) {
            return GeofenceVerificationResult(
                allowed = false,
                message = "GPS request timed out after 10 seconds. Move near a window or enable High-Accuracy GPS and retry."
            )
        }

        if (isMockLocation(location)) {
            return GeofenceVerificationResult(
                allowed = false,
                isMockLocation = true,
                message = "Mock / spoofed GPS location detected. Disable mock location apps or Developer Options location spoofing to check in."
            )
        }

        val exactMeters = haversineDistanceMeters(
            location.latitude,
            location.longitude,
            targetLatitude,
            targetLongitude
        )
        val roundedMeters = exactMeters.roundToInt()
        val accuracyMeters = location.accuracy.roundToInt()
        val poorAccuracyWarning = if (accuracyMeters > LOW_ACCURACY_THRESHOLD_METERS) {
            "GPS accuracy is low (±${accuracyMeters}m). Enable Precise Location for accurate ${radius}m verification."
        } else {
            null
        }

        val withinGeofence = exactMeters <= radius
        val verifiedAt = Instant.now().toString()
        val geo = GeoReading(
            lat = String.format(Locale.US, "%.6f", location.latitude).toDouble(),
            lng = String.format(Locale.US, "%.6f", location.longitude).toDouble(),
            accuracy = accuracyMeters,
            distanceMeters = roundedMeters,
            withinGeofence = withinGeofence,
            verifiedAt = verifiedAt,
        )

        if (!withinGeofence) {
            val distLabel = if (exactMeters > radius && roundedMeters <= radius) {
                String.format(Locale.US, "%.1fm", exactMeters)
            } else {
                "${roundedMeters}m"
            }
            return GeofenceVerificationResult(
                allowed = false,
                distanceMeters = roundedMeters,
                accuracyMeters = accuracyMeters,
                poorAccuracyWarning = poorAccuracyWarning,
                message = "You are $distLabel away from the Innovation Lab. You must be within ${radius}m to check in.",
                geo = geo,
            )
        }

        return GeofenceVerificationResult(
            allowed = true,
            distanceMeters = roundedMeters,
            accuracyMeters = accuracyMeters,
            poorAccuracyWarning = poorAccuracyWarning,
            message = "Location verified (${roundedMeters}m from Innovation Lab, within ${radius}m radius).",
            geo = geo,
        )
    }

    suspend fun captureLabCoordinates(context: Context): CapturedCoordinatesResult {
        if (!hasLocationPermission(context)) {
            return CapturedCoordinatesResult(
                ok = false,
                error = "Location permission is required to capture lab coordinates."
            )
        }
        if (!isDeviceLocationEnabled(context)) {
            return CapturedCoordinatesResult(
                ok = false,
                error = "Turn on Device Location / GPS before capturing lab coordinates."
            )
        }

        val location = try {
            requestFreshHighAccuracyLocation(context)
        } catch (err: Exception) {
            return CapturedCoordinatesResult(
                ok = false,
                error = err.localizedMessage ?: "Failed to read GPS coordinates."
            )
        } ?: return CapturedCoordinatesResult(
            ok = false,
            error = "GPS timed out after 10 seconds. Try again with clear GPS signal."
        )

        if (isMockLocation(location)) {
            return CapturedCoordinatesResult(
                ok = false,
                isMockLocation = true,
                error = "Mock location detected. Disable GPS spoofing before setting the Innovation Lab coordinates."
            )
        }

        val lat = String.format(Locale.US, "%.6f", location.latitude).toDouble()
        val lng = String.format(Locale.US, "%.6f", location.longitude).toDouble()
        val accuracy = location.accuracy.roundToInt()
        val warning = if (accuracy > LOW_ACCURACY_THRESHOLD_METERS) {
            "Measured accuracy is ±${accuracy}m. Stand inside the Innovation Lab with Precise GPS enabled for best results."
        } else {
            null
        }

        return CapturedCoordinatesResult(
            ok = true,
            latitude = lat,
            longitude = lng,
            accuracyMeters = accuracy,
            poorAccuracyWarning = warning,
        )
    }
}
