const fs = require('node:fs');
const path = require('node:path');
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const WIDGET_LAYOUT_XML = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:padding="14dp"
    android:background="@drawable/form_widget_bg">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:gravity="center_vertical">

        <TextView
            android:id="@+id/widget_brand"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:text="FORM"
            android:textColor="#c7fa65"
            android:textSize="11sp"
            android:textStyle="bold"
            android:letterSpacing="0.16" />

        <TextView
            android:id="@+id/widget_steps_badge"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="0 steps"
            android:textColor="#c7fa65"
            android:textSize="11sp"
            android:textStyle="bold" />
    </LinearLayout>

    <TextView
        android:id="@+id/widget_workout"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="8dp"
        android:text="Today's Workout"
        android:textColor="#f5f5f7"
        android:textSize="18sp"
        android:textStyle="bold"
        android:maxLines="1"
        android:ellipsize="end" />

    <TextView
        android:id="@+id/widget_subtitle"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="3dp"
        android:text="Tap to train · Built by Mukesh Kannan"
        android:textColor="#98989f"
        android:textSize="11sp"
        android:maxLines="1"
        android:ellipsize="end" />
</LinearLayout>
`;

const WIDGET_BG_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#161b14" />
    <stroke android:width="1dp" android:color="#4dc7fa65" />
    <corners android:radius="20dp" />
</shape>
`;

const WIDGET_INFO_XML = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="180dp"
    android:minHeight="84dp"
    android:targetCellWidth="4"
    android:targetCellHeight="2"
    android:updatePeriodMillis="1800000"
    android:initialLayout="@layout/form_widget"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen" />
`;

function widgetKotlinSource(packageName) {
  return `package ${packageName}

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.widget.RemoteViews
import org.json.JSONObject
import java.io.File
import java.text.NumberFormat
import java.util.Locale

class FormWidgetProvider : AppWidgetProvider() {
    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        for (appWidgetId in appWidgetIds) {
            updateWidget(context, appWidgetManager, appWidgetId)
        }
    }

    companion object {
        fun updateWidget(
            context: Context,
            appWidgetManager: AppWidgetManager,
            appWidgetId: Int
        ) {
            val views = RemoteViews(context.packageName, R.layout.form_widget)
            var workout = "Open FORM"
            var subtitle = "Tap to start today's session"
            var stepsText = "0 steps"

            try {
                val stateFile = File(context.filesDir, "form-widget-state.json")
                if (stateFile.exists()) {
                    val json = JSONObject(stateFile.readText())
                    workout = json.optString("workout", workout)
                    val programName = json.optString("programName", "")
                    val steps = json.optInt("steps", 0)
                    val goal = json.optInt("stepGoal", 10000)
                    val formattedSteps = NumberFormat.getIntegerInstance(Locale.getDefault()).format(steps)
                    val formattedGoal = NumberFormat.getIntegerInstance(Locale.getDefault()).format(goal)
                    stepsText = "$formattedSteps / $formattedGoal steps"
                    if (programName.isNotEmpty()) {
                        subtitle = programName
                    }
                }
            } catch (_: Exception) {
                // Keep defaults when state has not been written yet.
            }

            views.setTextViewText(R.id.widget_workout, workout)
            views.setTextViewText(R.id.widget_subtitle, subtitle)
            views.setTextViewText(R.id.widget_steps_badge, stepsText)

            val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
            if (launchIntent != null) {
                val pendingIntent = PendingIntent.getActivity(
                    context,
                    0,
                    launchIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                views.setOnClickPendingIntent(R.id.widget_root, pendingIntent)
            }

            appWidgetManager.updateAppWidget(appWidgetId, views)
        }
    }
}
`;
}

const withAndroidWidget = config => {
  config = withAndroidManifest(config, mod => {
    const app = mod.modResults.manifest.application?.[0];
    if (!app) return mod;
    app.receiver = app.receiver || [];
    const exists = app.receiver.some(r => r.$?.['android:name'] === '.FormWidgetProvider');
    if (!exists) {
      app.receiver.push({
        $: {
          'android:name': '.FormWidgetProvider',
          'android:exported': 'true',
          'android:label': 'FORM Today',
        },
        'intent-filter': [
          {
            action: [
              {
                $: {
                  'android:name': 'android.appwidget.action.APPWIDGET_UPDATE',
                },
              },
            ],
          },
        ],
        'meta-data': [
          {
            $: {
              'android:name': 'android.appwidget.provider',
              'android:resource': '@xml/form_widget_info',
            },
          },
        ],
      });
    }
    return mod;
  });

  config = withDangerousMod(config, [
    'android',
    async mod => {
      const projectRoot = mod.modRequest.platformProjectRoot;
      const pkg = mod.android?.package || 'com.formfitness.app';
      const resRoot = path.join(projectRoot, 'app', 'src', 'main', 'res');
      const javaRoot = path.join(projectRoot, 'app', 'src', 'main', 'java', ...pkg.split('.'));

      fs.mkdirSync(path.join(resRoot, 'layout'), { recursive: true });
      fs.mkdirSync(path.join(resRoot, 'drawable'), { recursive: true });
      fs.mkdirSync(path.join(resRoot, 'xml'), { recursive: true });
      fs.mkdirSync(javaRoot, { recursive: true });

      fs.writeFileSync(path.join(resRoot, 'layout', 'form_widget.xml'), WIDGET_LAYOUT_XML, 'utf8');
      fs.writeFileSync(path.join(resRoot, 'drawable', 'form_widget_bg.xml'), WIDGET_BG_XML, 'utf8');
      fs.writeFileSync(path.join(resRoot, 'xml', 'form_widget_info.xml'), WIDGET_INFO_XML, 'utf8');
      fs.writeFileSync(path.join(javaRoot, 'FormWidgetProvider.kt'), widgetKotlinSource(pkg), 'utf8');
      return mod;
    },
  ]);

  return config;
};

module.exports = withAndroidWidget;
