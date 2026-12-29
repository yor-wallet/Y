plugins {
    alias(libs.plugins.android.library)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
}
android { namespace = "com.omwallet.feature.member" }
dependencies {
    implementation(project(":core-ui"))
    /* 16.0.0: the live camera of the identity check (document scanned, face filmed) */
    implementation(libs.androidx.camera.camera2)
    implementation(libs.androidx.camera.lifecycle)
    implementation(libs.androidx.camera.video)
    implementation(libs.androidx.camera.view)
}
