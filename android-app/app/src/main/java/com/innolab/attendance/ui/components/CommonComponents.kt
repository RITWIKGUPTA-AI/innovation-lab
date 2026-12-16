package com.innolab.attendance.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.CloudOff
import androidx.compose.material.icons.outlined.ErrorOutline
import androidx.compose.material.icons.outlined.Info
import androidx.compose.material.icons.outlined.WarningAmber
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.innolab.attendance.ui.theme.AmberBg
import com.innolab.attendance.ui.theme.AmberBorder
import com.innolab.attendance.ui.theme.AmberText
import com.innolab.attendance.ui.theme.CardBg
import com.innolab.attendance.ui.theme.EmeraldBg
import com.innolab.attendance.ui.theme.EmeraldBorder
import com.innolab.attendance.ui.theme.EmeraldText
import com.innolab.attendance.ui.theme.NavyPrimary
import com.innolab.attendance.ui.theme.RedBg
import com.innolab.attendance.ui.theme.RedBorder
import com.innolab.attendance.ui.theme.RedText
import com.innolab.attendance.ui.theme.SlateBorder
import com.innolab.attendance.ui.theme.SlateMuted
import com.innolab.attendance.ui.theme.TealAccent
import com.innolab.attendance.ui.theme.TealBorder
import com.innolab.attendance.ui.theme.TealSoft

enum class BannerTone {
    INFO,
    SUCCESS,
    WARNING,
    ERROR,
}

@Composable
fun OfflineBanner(isOnline: Boolean, modifier: Modifier = Modifier) {
    if (isOnline) return
    Surface(
        modifier = modifier.fillMaxWidth(),
        color = AmberBg,
        border = BorderStroke(1.dp, AmberBorder),
        shape = RoundedCornerShape(10.dp),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Icon(
                imageVector = Icons.Outlined.CloudOff,
                contentDescription = null,
                tint = AmberText,
                modifier = Modifier.size(18.dp),
            )
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "You are offline — showing saved data",
                    style = MaterialTheme.typography.labelMedium.copy(color = AmberText),
                )
                Text(
                    text = "Check-in, check-out, and edits require an active internet connection.",
                    style = MaterialTheme.typography.bodySmall.copy(color = AmberText),
                )
            }
        }
    }
}

@Composable
fun AlertBanner(
    message: String,
    tone: BannerTone = BannerTone.INFO,
    modifier: Modifier = Modifier,
) {
    val (bg, border, fg, icon) = when (tone) {
        BannerTone.SUCCESS -> listOf(EmeraldBg, EmeraldBorder, EmeraldText, Icons.Outlined.Info)
        BannerTone.WARNING -> listOf(AmberBg, AmberBorder, AmberText, Icons.Outlined.WarningAmber)
        BannerTone.ERROR -> listOf(RedBg, RedBorder, RedText, Icons.Outlined.ErrorOutline)
        BannerTone.INFO -> listOf(TealSoft, TealBorder, NavyPrimary, Icons.Outlined.Info)
    }

    @Suppress("UNCHECKED_CAST")
    val iconVec = icon as androidx.compose.ui.graphics.vector.ImageVector
    Surface(
        modifier = modifier.fillMaxWidth(),
        color = bg as Color,
        border = BorderStroke(1.dp, border as Color),
        shape = RoundedCornerShape(10.dp),
    ) {
        Row(
            modifier = Modifier.padding(12.dp),
            verticalAlignment = Alignment.Top,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Icon(
                imageVector = iconVec,
                contentDescription = null,
                tint = fg as Color,
                modifier = Modifier.size(18.dp),
            )
            Text(
                text = message,
                style = MaterialTheme.typography.bodySmall.copy(color = fg, fontWeight = FontWeight.Medium),
                modifier = Modifier.weight(1f),
            )
        }
    }
}

@Composable
fun InnoCard(
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit,
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        color = CardBg,
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(1.dp, SlateBorder),
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            content = content,
        )
    }
}

@Composable
fun StatusTag(
    label: String,
    tone: BannerTone,
    modifier: Modifier = Modifier,
) {
    val (bg, border, fg) = when (tone) {
        BannerTone.SUCCESS -> Triple(EmeraldBg, EmeraldBorder, EmeraldText)
        BannerTone.WARNING -> Triple(AmberBg, AmberBorder, AmberText)
        BannerTone.ERROR -> Triple(RedBg, RedBorder, RedText)
        BannerTone.INFO -> Triple(TealSoft, TealBorder, TealAccent)
    }
    Surface(
        modifier = modifier,
        color = bg,
        border = BorderStroke(1.dp, border),
        shape = RoundedCornerShape(6.dp),
    ) {
        Text(
            text = label,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
            style = TextStyle(
                color = fg,
                fontSize = 11.sp,
                fontWeight = FontWeight.SemiBold,
            ),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
fun MetricTile(
    label: String,
    value: String,
    caption: String? = null,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier,
        color = CardBg,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, SlateBorder),
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Text(
                text = label.uppercase(),
                style = TextStyle(
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold,
                    color = SlateMuted,
                    letterSpacing = 0.6.sp,
                ),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = value,
                style = TextStyle(
                    fontSize = 22.sp,
                    fontWeight = FontWeight.Bold,
                    color = NavyPrimary,
                    fontFeatureSettings = "tnum",
                ),
            )
            if (!caption.isNullOrBlank()) {
                Spacer(modifier = Modifier.height(2.dp))
                Text(
                    text = caption,
                    style = MaterialTheme.typography.bodySmall,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

@Composable
fun BayOccupancyRow(
    name: String,
    status: String,
    occupiedSeats: Int,
    totalSeats: Int,
) {
    val safeTotal = totalSeats.coerceAtLeast(1)
    val freeSeats = (totalSeats - occupiedSeats).coerceAtLeast(0)
    val ratio = (occupiedSeats.toFloat() / safeTotal.toFloat()).coerceIn(0f, 1f)
    val tone = when (status) {
        "Open" -> BannerTone.SUCCESS
        "Maintenance" -> BannerTone.WARNING
        else -> BannerTone.ERROR
    }

    Column(modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = name,
                style = MaterialTheme.typography.titleMedium,
                modifier = Modifier.weight(1f),
            )
            StatusTag(label = status, tone = tone)
        }
        Spacer(modifier = Modifier.height(6.dp))
        LinearProgressIndicator(
            progress = { ratio },
            modifier = Modifier
                .fillMaxWidth()
                .height(6.dp)
                .clip(RoundedCornerShape(4.dp)),
            color = if (status == "Open") TealAccent else AmberText,
            trackColor = Color(0xFFE2E8F0),
        )
        Spacer(modifier = Modifier.height(4.dp))
        Text(
            text = "$freeSeats of $totalSeats seats free · $occupiedSeats inside",
            style = MaterialTheme.typography.bodySmall.copy(fontFeatureSettings = "tnum"),
        )
    }
}

@Composable
fun ConfirmActionDialog(
    title: String,
    message: String,
    confirmLabel: String,
    isDestructive: Boolean = false,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(text = title, style = MaterialTheme.typography.titleLarge) },
        text = { Text(text = message, style = MaterialTheme.typography.bodyMedium) },
        confirmButton = {
            OutlinedButton(
                onClick = onConfirm,
                colors = ButtonDefaults.outlinedButtonColors(
                    containerColor = if (isDestructive) Color(0xFFDC2626) else NavyPrimary,
                    contentColor = Color.White,
                ),
                border = null,
            ) {
                Text(confirmLabel)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancel")
            }
        },
    )
}
