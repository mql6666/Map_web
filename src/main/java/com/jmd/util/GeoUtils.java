package com.jmd.util;

import java.awt.geom.Point2D;

/**
 * 地理坐标转换工具类
 * 包含WGS84、GCJ02、BD09坐标系之间的转换
 * 这是原项目中复用价值最高的核心算法类
 */
public class GeoUtils {

    private static final double A = 6378245.0;
    private static final double EE = 0.00669342162296594323;
    private static final double X_PI = Math.PI * 3000.0 / 180.0;

    /**
     * WGS84转GCJ02
     */
    public static Point2D.Double wgs84ToGcj02(double lng, double lat) {
        if (outOfChina(lng, lat)) {
            return new Point2D.Double(lng, lat);
        }
        double[] delta = delta(lng, lat);
        return new Point2D.Double(lng + delta[0], lat + delta[1]);
    }

    /**
     * GCJ02转WGS84
     */
    public static Point2D.Double gcj02ToWgs84(double lng, double lat) {
        if (outOfChina(lng, lat)) {
            return new Point2D.Double(lng, lat);
        }
        double[] delta = delta(lng, lat);
        return new Point2D.Double(lng - delta[0], lat - delta[1]);
    }

    /**
     * GCJ02转BD09
     */
    public static Point2D.Double gcj02ToBd09(double lng, double lat) {
        double z = Math.sqrt(lng * lng + lat * lat) + 0.00002 * Math.sin(lat * X_PI);
        double theta = Math.atan2(lat, lng) + 0.000003 * Math.cos(lng * X_PI);
        double bdLng = z * Math.cos(theta) + 0.0065;
        double bdLat = z * Math.sin(theta) + 0.006;
        return new Point2D.Double(bdLng, bdLat);
    }

    /**
     * BD09转GCJ02
     */
    public static Point2D.Double bd09ToGcj02(double lng, double lat) {
        double x = lng - 0.0065;
        double y = lat - 0.006;
        double z = Math.sqrt(x * x + y * y) - 0.00002 * Math.sin(y * X_PI);
        double theta = Math.atan2(y, x) - 0.000003 * Math.cos(x * X_PI);
        double gcjLng = z * Math.cos(theta);
        double gcjLat = z * Math.sin(theta);
        return new Point2D.Double(gcjLng, gcjLat);
    }

    /**
     * WGS84转BD09
     */
    public static Point2D.Double wgs84ToBd09(double lng, double lat) {
        Point2D.Double gcj = wgs84ToGcj02(lng, lat);
        return gcj02ToBd09(gcj.x, gcj.y);
    }

    /**
     * BD09转WGS84
     */
    public static Point2D.Double bd09ToWgs84(double lng, double lat) {
        Point2D.Double gcj = bd09ToGcj02(lng, lat);
        return gcj02ToWgs84(gcj.x, gcj.y);
    }

    /**
     * 判断坐标是否在中国境外
     */
    private static boolean outOfChina(double lng, double lat) {
        return lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271;
    }

    /**
     * 计算偏移量
     */
    private static double[] delta(double lng, double lat) {
        double dLat = transformLat(lng - 105.0, lat - 35.0);
        double dLng = transformLng(lng - 105.0, lat - 35.0);
        double radLat = lat / 180.0 * Math.PI;
        double magic = Math.sin(radLat);
        magic = 1 - EE * magic * magic;
        double sqrtMagic = Math.sqrt(magic);
        dLat = (dLat * 180.0) / (A * (1 - EE) / (magic * sqrtMagic) * Math.PI);
        dLng = (dLng * 180.0) / (A / sqrtMagic * Math.cos(radLat) * Math.PI);
        return new double[]{dLng, dLat};
    }

    private static double transformLat(double x, double y) {
        double ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
        ret += (20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0 / 3.0;
        ret += (20.0 * Math.sin(y * Math.PI) + 40.0 * Math.sin(y / 3.0 * Math.PI)) * 2.0 / 3.0;
        ret += (160.0 * Math.sin(y / 12.0 * Math.PI) + 320 * Math.sin(y * Math.PI / 30.0)) * 2.0 / 3.0;
        return ret;
    }

    private static double transformLng(double x, double y) {
        double ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
        ret += (20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0 / 3.0;
        ret += (20.0 * Math.sin(x * Math.PI) + 40.0 * Math.sin(x / 3.0 * Math.PI)) * 2.0 / 3.0;
        ret += (150.0 * Math.sin(x / 12.0 * Math.PI) + 300.0 * Math.sin(x / 30.0 * Math.PI)) * 2.0 / 3.0;
        return ret;
    }
}