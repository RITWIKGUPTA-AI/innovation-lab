package com.innolab.attendance.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

val NavyPrimary = Color(0xFF091426)
val NavyLight = Color(0xFF162442)
val TealAccent = Color(0xFF0D9488)
val TealSoft = Color(0xFFF0FDFA)
val TealBorder = Color(0xFF99F6E4)

val CanvasBg = Color(0xFFF4F6F9)
val CardBg = Color(0xFFFFFFFF)
val SlateBorder = Color(0xFFE2E8F0)
val SlateMuted = Color(0xFF64748B)
val SlateDark = Color(0xFF334155)

val EmeraldBg = Color(0xFFECFDF5)
val EmeraldText = Color(0xFF065F46)
val EmeraldBorder = Color(0xFFA7F3D0)

val AmberBg = Color(0xFFFFFBEB)
val AmberText = Color(0xFF92400E)
val AmberBorder = Color(0xFFFDE68A)

val RedBg = Color(0xFFFEF2F2)
val RedText = Color(0xFF991B1B)
val RedBorder = Color(0xFFFECACA)

private val InnoLabColorScheme = lightColorScheme(
    primary = NavyPrimary,
    onPrimary = Color.White,
    secondary = TealAccent,
    onSecondary = Color.White,
    background = CanvasBg,
    onBackground = NavyPrimary,
    surface = CardBg,
    onSurface = NavyPrimary,
    surfaceVariant = Color(0xFFF8FAFC),
    onSurfaceVariant = SlateMuted,
    outline = SlateBorder,
    error = Color(0xFFDC2626),
    onError = Color.White,
)

private val InnoLabTypography = Typography(
    headlineSmall = TextStyle(
        fontSize = 22.sp,
        fontWeight = FontWeight.Bold,
        color = NavyPrimary,
        letterSpacing = (-0.3).sp,
    ),
    titleLarge = TextStyle(
        fontSize = 18.sp,
        fontWeight = FontWeight.Bold,
        color = NavyPrimary,
    ),
    titleMedium = TextStyle(
        fontSize = 15.sp,
        fontWeight = FontWeight.SemiBold,
        color = NavyPrimary,
    ),
    bodyMedium = TextStyle(
        fontSize = 14.sp,
        color = SlateDark,
        lineHeight = 20.sp,
    ),
    bodySmall = TextStyle(
        fontSize = 12.sp,
        color = SlateMuted,
        lineHeight = 17.sp,
    ),
    labelMedium = TextStyle(
        fontSize = 12.sp,
        fontWeight = FontWeight.SemiBold,
    ),
)

@Composable
fun InnoLabTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = InnoLabColorScheme,
        typography = InnoLabTypography,
        content = content,
    )
}
