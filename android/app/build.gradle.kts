plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
}

/* Release signing: provided by the environment (never committed). Without it, the release bundle is built UNSIGNED. */
val keystorePath: String? = System.getenv("OM_KEYSTORE")
/* Release code shrinking (R8) is on by default (≈ 4.4 MB). `-PomShrink=false` builds the same release without shrinking (≈ 14 MB, the size of the debug build): same features. */
val shrink: Boolean = (findProperty("omShrink") as String?) != "false"

android {
    namespace = "com.omwallet.app"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.omwallet.android"
        minSdk = 26
        targetSdk = 35
        versionCode = 150800
        versionName = "15.8.0"
        /* Google sign-in: the « Web application » OAuth client ID of the Google Cloud project (also enabled in Supabase > Authentication > Google). Empty = the Google button is not shown. Never a secret. */
        buildConfigField("String", "GOOGLE_WEB_CLIENT_ID", "\"${(findProperty("googleWebClientId") as String?) ?: System.getenv("GOOGLE_WEB_CLIENT_ID") ?: ""}\"")
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }
    signingConfigs {
        if (keystorePath != null) create("release") {
            storeFile = file(keystorePath)
            storePassword = System.getenv("OM_KEYSTORE_PASSWORD")
            keyAlias = System.getenv("OM_KEY_ALIAS")
            keyPassword = System.getenv("OM_KEY_PASSWORD")
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = shrink
            /* an account opens on a real smartphone only (PhoneOnly.kt); -PomVirtual: a trial of this very build on an imitated phone, never published */
            buildConfigField("boolean", "VIRTUAL", "${findProperty("omVirtual") != null}")
            isShrinkResources = shrink
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            if (keystorePath != null) signingConfig = signingConfigs.getByName("release")
        }
        debug { applicationIdSuffix = ".debug"; versionNameSuffix = "-debug"; buildConfigField("boolean", "VIRTUAL", "true") }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildFeatures { compose = true; buildConfig = true }
    androidResources { localeFilters += listOf("en", "fr", "ar") }       /* only the app's three languages are packaged */
    testOptions { unitTests.isIncludeAndroidResources = true }
    /* the local test server is used by the JVM tests and by the test on a real Android (RealStickTest) */
    sourceSets { listOf("test", "androidTest").forEach { getByName(it).java.srcDir("src/sharedTest/kotlin") } }
    packaging { resources.excludes += setOf("/META-INF/versions/9/OSGI-INF/MANIFEST.MF", "/META-INF/{AL2.0,LGPL2.1}", "/META-INF/versions/9/previous-compilation-data.bin") }
}

dependencies {
    implementation(project(":core-ui"))
    implementation(project(":feature-dashboard"))
    implementation(project(":feature-assets"))
    implementation(project(":feature-markets"))
    implementation(project(":feature-deposit"))
    implementation(project(":feature-withdraw"))
    implementation(project(":feature-send"))
    implementation(project(":feature-history"))
    implementation(project(":feature-admin"))
    implementation(project(":feature-usbkey"))
    implementation(project(":feature-security"))
    implementation(project(":feature-member"))
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.appcompat)
    implementation(libs.androidx.splashscreen)
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.navigation.compose)
    implementation(libs.androidx.metrics)
    implementation(libs.androidx.profileinstaller)
    implementation(libs.androidx.work)
    implementation(libs.androidx.biometric)
    implementation(libs.androidx.credentials)
    implementation(libs.androidx.credentials.play)
    implementation(libs.google.googleid)
    testImplementation(libs.junit)
    testImplementation(libs.robolectric)
    testImplementation(libs.androidx.test.core)
    testImplementation(libs.kotlinx.coroutines.test)
    testImplementation(libs.okhttp.mockwebserver)
    testImplementation(libs.zxing.core)          /* reads the deposit QR code drawn on screen */
    testImplementation(platform(libs.compose.bom))
    testImplementation(libs.compose.ui.test.junit4)
    testImplementation(libs.bouncycastle)
    debugImplementation(libs.compose.ui.test.manifest)
    /* on a real Android: gradle :app:connectedDebugAndroidTest (the USB stick itself is driven by tools/android-stick.sh) */
    androidTestImplementation(platform(libs.compose.bom))
    androidTestImplementation(libs.compose.ui.test.junit4)
    androidTestImplementation(libs.androidx.test.runner)
    androidTestImplementation(libs.androidx.test.ext)
    androidTestImplementation(libs.androidx.uiautomator)
    androidTestImplementation(libs.okhttp.mockwebserver)
    androidTestImplementation(libs.bouncycastle)
}
