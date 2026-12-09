package com.medlex.study;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

public class StudyWidget extends AppWidgetProvider {
    static final String OPEN_TODAY = "com.medlex.study.OPEN_TODAY";
    private static final String REFRESH_DAY = "com.medlex.study.REFRESH_WIDGET_DAY";

    static void saveToday(Context context, String day, String status, int learned, int reviewed) {
        if (!today().equals(day) || !("pending".equals(status) || "active".equals(status)
                || "done".equals(status) || "empty".equals(status))) return;

        SharedPreferences state = preferences(context);
        if (day.equals(state.getString("day", ""))
                && status.equals(state.getString("status", ""))
                && learned == state.getInt("learned", 0)
                && reviewed == state.getInt("reviewed", 0)) return;
        state.edit()
            .putString("day", day)
            .putString("status", status)
            .putInt("learned", learned)
            .putInt("reviewed", reviewed)
            .apply();
        updateAll(context);
    }

    private static SharedPreferences preferences(Context context) {
        return context.getSharedPreferences("study_widget", Context.MODE_PRIVATE);
    }

    private static String today() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).format(new Date());
    }

    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        manager.updateAppWidget(ids, views(context));
        scheduleNextDay(context);
    }

    @Override public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        String action = intent.getAction();
        if (REFRESH_DAY.equals(action) || Intent.ACTION_BOOT_COMPLETED.equals(action)
                || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)
                || Intent.ACTION_TIME_CHANGED.equals(action) || Intent.ACTION_TIMEZONE_CHANGED.equals(action)) {
            if (updateAll(context)) scheduleNextDay(context);
        }
    }

    @Override public void onDisabled(Context context) {
        context.getSystemService(AlarmManager.class).cancel(dayRefresh(context));
    }

    private static boolean updateAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, StudyWidget.class));
        if (ids.length == 0) return false;
        manager.updateAppWidget(ids, views(context));
        return true;
    }

    private static RemoteViews views(Context context) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.study_widget);
        SharedPreferences state = preferences(context);
        int title = R.string.study_widget_pending;
        String detail = context.getString(R.string.study_widget_open);
        if (today().equals(state.getString("day", ""))) {
            switch (state.getString("status", "")) {
                case "done": title = R.string.study_widget_done; break;
                case "active": title = R.string.study_widget_active; break;
                case "empty": title = R.string.study_widget_empty; break;
                default: title = R.string.study_widget_pending;
            }
            int learned = state.getInt("learned", 0);
            int reviewed = state.getInt("reviewed", 0);
            if (learned > 0 || reviewed > 0) {
                detail = context.getString(R.string.study_widget_progress, learned, reviewed);
            }
        }
        views.setTextViewText(R.id.widget_status, context.getString(title));
        views.setTextViewText(R.id.widget_detail, detail);
        Intent open = new Intent(context, MainActivity.class).setAction(OPEN_TODAY)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        views.setOnClickPendingIntent(R.id.widget_card,
            PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_IMMUTABLE));
        return views;
    }

    private static PendingIntent dayRefresh(Context context) {
        Intent refresh = new Intent(context, StudyWidget.class).setAction(REFRESH_DAY);
        return PendingIntent.getBroadcast(context, 0, refresh, PendingIntent.FLAG_IMMUTABLE);
    }

    private static void scheduleNextDay(Context context) {
        Calendar midnight = Calendar.getInstance();
        midnight.add(Calendar.DATE, 1);
        midnight.set(Calendar.HOUR_OF_DAY, 0);
        midnight.set(Calendar.MINUTE, 0);
        midnight.set(Calendar.SECOND, 0);
        midnight.set(Calendar.MILLISECOND, 0);
        context.getSystemService(AlarmManager.class).setAndAllowWhileIdle(
            AlarmManager.RTC, midnight.getTimeInMillis(), dayRefresh(context));
    }
}
