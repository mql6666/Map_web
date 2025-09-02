"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { MapPin, Layers, Eye, RefreshCw, Settings, Info, AlertCircle } from "lucide-react"
import { Switch } from "@/components/ui/switch"

// OpenLayers imports
import Map from 'ol/Map'
import View from 'ol/View'
import TileLayer from 'ol/layer/Tile'
import XYZ from 'ol/source/XYZ'
import OSM from 'ol/source/OSM'
import TileDebug from 'ol/source/TileDebug'
import { fromLonLat, toLonLat } from 'ol/proj'
import { defaults as defaultControls } from 'ol/control'
import { defaults as defaultInteractions } from 'ol/interaction'
import ZoomSlider from 'ol/control/ZoomSlider'
import FullScreen from 'ol/control/FullScreen'
import 'ol/ol.css'

// 地图类型选项
const MAP_TYPES = [
  { value: "tianditu_vec", label: "天地图 - 矢量" },
  { value: "tianditu_img", label: "天地图 - 影像" },
  { value: "tianditu_ter", label: "天地图 - 地形" },
  { value: "tianditu_vec_c", label: "天地图 - 矢量(中国)" },
  { value: "tianditu_img_c", label: "天地图 - 影像(中国)" },
  { value: "tianditu_ter_c", label: "天地图 - 地形(中国)" },
  { value: "openstreetmap", label: "OpenStreetMap" },
  { value: "google", label: "Google Maps" },
  { value: "bing", label: "Bing Maps" }
]

// 底图选项
const BASE_LAYERS = [
  { value: "none", label: "无底图" },
  { value: "osm", label: "OpenStreetMap" },
  { value: "tianditu_img", label: "天地图影像" }
]

// 预定义的中心点
const PRESET_CENTERS = [
  { name: "北京", coords: [116.3974, 39.9093], zoom: 10 },
  { name: "上海", coords: [121.4737, 31.2304], zoom: 10 },
  { name: "广州", coords: [113.2644, 23.1291], zoom: 10 },
  { name: "深圳", coords: [114.0579, 22.5431], zoom: 10 },
  { name: "杭州", coords: [120.1551, 30.2741], zoom: 10 },
  { name: "自定义", coords: [116.3974, 39.9093], zoom: 10 }
]

interface TileRangeInfo {
  available: boolean
  message: string
  minX?: number
  maxX?: number
  minY?: number
  maxY?: number
  tileCount?: number
}

export function OpenLayersTilePreview() {
  // 地图配置状态
  const [mapType, setMapType] = useState("tianditu_vec")
  const [baseLayer, setBaseLayer] = useState("osm")
  const [showTileGrid, setShowTileGrid] = useState(true)
  const [showTileDebug, setShowTileDebug] = useState(false)
  
  // 地图视图状态
  const [center, setCenter] = useState([116.3974, 39.9093])
  const [zoom, setZoom] = useState(10)
  const [customCenter, setCustomCenter] = useState({ lon: 116.3974, lat: 39.9093 })
  const [selectedPreset, setSelectedPreset] = useState("北京")
  
  // 界面状态
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [tileRangeInfo, setTileRangeInfo] = useState<TileRangeInfo | null>(null)
  
  // OpenLayers地图实例
  const mapRef = useRef<Map | null>(null)
  const mapElementRef = useRef<HTMLDivElement>(null)
  const isUserInteraction = useRef(false)
  
  // 初始化地图
  const initializeMap = () => {
    if (!mapElementRef.current) return
    
    // 清理现有地图
    if (mapRef.current) {
      mapRef.current.setTarget(undefined)
    }
    
    // 创建地图图层
    const layers: TileLayer[] = []
    
    // 底图图层
    if (baseLayer !== "none") {
      let baseSource
      if (baseLayer === "osm") {
        baseSource = new OSM()
      } else if (baseLayer === "tianditu_img") {
        baseSource = new XYZ({
          url: 'http://t4.tianditu.com/DataServer?T=img_w&tk=81b9a9cf3e4be1df181e7bf54c5949fc&x={x}&y={y}&l={z}',
        })
      }
      
      if (baseSource) {
        layers.push(new TileLayer({
          source: baseSource,
          opacity: 0.7
        }))
      }
    }
    
    // 瓦片调试图层
    if (showTileDebug) {
      const osmSource = new OSM()
      layers.push(new TileLayer({
        source: new TileDebug({
          projection: 'EPSG:3857',
          tileGrid: osmSource.getTileGrid()
        })
      }))
    }
    
    // 主要瓦片图层（本地瓦片）
    if (mapType) {
      const tileLayer = new TileLayer({
        source: new XYZ({
          url: `/api/preview/tile?path=${mapType}/{z}/{x}/{y}.png`,
          projection: 'EPSG:3857'
        }),
        opacity: showTileGrid ? 0.8 : 1.0
      })
      layers.push(tileLayer)
    }
    
    // 创建地图
    const map = new Map({
      target: mapElementRef.current,
      layers: layers,
      view: new View({
        projection: 'EPSG:3857',
        center: fromLonLat(center),
        zoom: zoom,
        minZoom: 1,
        maxZoom: 20
      }),
      controls: defaultControls({
        attribution: false,
        zoom: true,
        rotate: false
      }).extend([
        new ZoomSlider(),
        new FullScreen()
      ]),
      interactions: defaultInteractions({
        doubleClickZoom: true,
        dragPan: true,
        mouseWheelZoom: true,
        pinchZoom: true
      })
    })
    
    // 监听地图视图变化（节流处理）
    let updateTimeout: NodeJS.Timeout | null = null
    map.getView().on('change', () => {
      isUserInteraction.current = true // 标记为用户交互
      
      if (updateTimeout) {
        clearTimeout(updateTimeout)
      }
      updateTimeout = setTimeout(() => {
        const view = map.getView()
        const newCenter = view.getCenter()
        const newZoom = view.getZoom()
        
        if (newCenter && newZoom) {
          const lonLat = toLonLat(newCenter)
          setCenter([lonLat[0], lonLat[1]])
          setZoom(Math.round(newZoom))
        }
      }, 500) // 500ms 节流，按照规范优化
    })
    
    mapRef.current = map
  }
  
  // 获取瓦片范围信息
  const fetchTileRange = async () => {
    if (!mapType || zoom < 0) return
    
    setLoading(true)
    setError(null)
    
    try {
      const response = await fetch(`/api/preview/tile-range?mapType=${encodeURIComponent(mapType)}&zoom=${zoom}`)
      if (!response.ok) {
        throw new Error(`获取瓦片范围失败: ${response.status}`)
      }
      const data: TileRangeInfo = await response.json()
      setTileRangeInfo(data)
      
      if (data.available) {
        setSuccess(`发现 ${data.tileCount} 个瓦片文件`)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "获取瓦片范围失败")
      setTileRangeInfo(null)
    } finally {
      setLoading(false)
    }
  }
  
  // 跳转到指定位置
  const jumpToLocation = () => {
    if (mapRef.current) {
      const view = mapRef.current.getView()
      const targetCenter = fromLonLat([customCenter.lon, customCenter.lat])
      
      // 使用flyTo方法实现平滑跳转动画，按照规范设置1秒持续时间
      view.animate({
        center: targetCenter,
        zoom: zoom,
        duration: 1000
      })
      
      // 更新状态
      setCenter([customCenter.lon, customCenter.lat])
    }
  }
  
  // 处理预设中心点选择
  const handlePresetChange = (preset: string) => {
    setSelectedPreset(preset)
    if (preset !== "自定义") {
      const presetData = PRESET_CENTERS.find(p => p.name === preset)
      if (presetData) {
        setCenter(presetData.coords)
        setZoom(presetData.zoom)
        setCustomCenter({ lon: presetData.coords[0], lat: presetData.coords[1] })
      }
    }
  }
  
  // 处理自定义中心点
  const handleCustomCenterChange = () => {
    setCenter([customCenter.lon, customCenter.lat])
    setSelectedPreset("自定义")
  }
  
  // 组件挂载和依赖更新时重新初始化地图
  useEffect(() => {
    initializeMap()
    return () => {
      if (mapRef.current) {
        mapRef.current.setTarget(undefined)
      }
    }
  }, [mapType, baseLayer, showTileDebug, showTileGrid])
  
  // 当中心点和缩放级别变化时更新地图视图（仅在用户手动操作时）
  useEffect(() => {
    if (mapRef.current && !isUserInteraction.current) {
      const view = mapRef.current.getView()
      const currentCenter = toLonLat(view.getCenter() || [0, 0])
      const currentZoom = view.getZoom() || 0
      
      // 只有当差异超过一定阈值时才更新
      const centerDiff = Math.abs(currentCenter[0] - center[0]) + Math.abs(currentCenter[1] - center[1])
      const zoomDiff = Math.abs(currentZoom - zoom)
      
      if (centerDiff > 0.001 || zoomDiff > 0.1) {
        view.setCenter(fromLonLat(center))
        view.setZoom(zoom)
      }
    }
    
    isUserInteraction.current = false
  }, [center, zoom])
  
  // 当地图类型或缩放级别变化时获取瓦片范围
  useEffect(() => {
    fetchTileRange()
  }, [mapType, zoom])
  
  return (
    <div className="container mx-auto p-6 max-w-7xl">
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 bg-green-500 rounded-lg">
            <MapPin className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-slate-800">地图瓦片预览</h1>
        </div>
        <p className="text-slate-600">使用OpenLayers在地图上预览本地瓦片数据</p>
      </div>
      
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        {/* 地图配置面板 */}
        <div className="xl:col-span-1 space-y-4">
          {/* 地图设置 */}
          <Card className="shadow-sm border-0 bg-white/70 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5 text-green-500" />
                地图设置
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="mapType">瓦片类型</Label>
                <Select value={mapType} onValueChange={setMapType}>
                  <SelectTrigger>
                    <SelectValue placeholder="选择瓦片类型" />
                  </SelectTrigger>
                  <SelectContent>
                    {MAP_TYPES.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <Label htmlFor="baseLayer">底图</Label>
                <Select value={baseLayer} onValueChange={setBaseLayer}>
                  <SelectTrigger>
                    <SelectValue placeholder="选择底图" />
                  </SelectTrigger>
                  <SelectContent>
                    {BASE_LAYERS.map((layer) => (
                      <SelectItem key={layer.value} value={layer.value}>
                        {layer.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="flex items-center justify-between">
                <Label htmlFor="showTileDebug">显示瓦片网格</Label>
                <Switch
                  id="showTileDebug"
                  checked={showTileDebug}
                  onCheckedChange={setShowTileDebug}
                />
              </div>
              
              <div className="flex items-center justify-between">
                <Label htmlFor="showTileGrid">瓦片透明</Label>
                <Switch
                  id="showTileGrid"
                  checked={showTileGrid}
                  onCheckedChange={setShowTileGrid}
                />
              </div>
            </CardContent>
          </Card>
          
          {/* 视图控制 */}
          <Card className="shadow-sm border-0 bg-white/70 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Eye className="h-5 w-5 text-green-500" />
                视图控制
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="preset">快速定位</Label>
                <Select value={selectedPreset} onValueChange={handlePresetChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="选择城市" />
                  </SelectTrigger>
                  <SelectContent>
                    {PRESET_CENTERS.map((preset) => (
                      <SelectItem key={preset.name} value={preset.name}>
                        {preset.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label htmlFor="lon" className="text-xs">经度</Label>
                  <Input
                    id="lon"
                    type="number"
                    step="0.001"
                    value={customCenter.lon}
                    onChange={(e) => setCustomCenter({
                      ...customCenter,
                      lon: parseFloat(e.target.value) || 0
                    })}
                    onBlur={handleCustomCenterChange}
                  />
                </div>
                <div>
                  <Label htmlFor="lat" className="text-xs">纬度</Label>
                  <Input
                    id="lat"
                    type="number"
                    step="0.001"
                    value={customCenter.lat}
                    onChange={(e) => setCustomCenter({
                      ...customCenter,
                      lat: parseFloat(e.target.value) || 0
                    })}
                    onBlur={handleCustomCenterChange}
                  />
                </div>
              </div>
              
              <div>
                <Label htmlFor="zoom">缩放级别</Label>
                <Input
                  id="zoom"
                  type="number"
                  min="1"
                  max="20"
                  value={zoom}
                  onChange={(e) => setZoom(parseInt(e.target.value) || 10)}
                />
              </div>
              
              <Button 
                onClick={jumpToLocation}
                className="w-full"
                variant="outline"
              >
                <MapPin className="mr-2 h-4 w-4" />
                跳转到位置
              </Button>
            </CardContent>
          </Card>
          
          {/* 瓦片信息 */}
          <Card className="shadow-sm border-0 bg-white/70 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Info className="h-5 w-5 text-green-500" />
                瓦片信息
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={fetchTileRange}
                  disabled={loading}
                >
                  <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {tileRangeInfo ? (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-600">可用状态:</span>
                    <span className={`font-medium ${tileRangeInfo.available ? 'text-green-600' : 'text-orange-600'}`}>
                      {tileRangeInfo.available ? "可用" : "不可用"}
                    </span>
                  </div>
                  {tileRangeInfo.available && (
                    <>
                      <div className="flex justify-between">
                        <span className="text-slate-600">X范围:</span>
                        <span className="font-medium">{tileRangeInfo.minX} - {tileRangeInfo.maxX}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600">Y范围:</span>
                        <span className="font-medium">{tileRangeInfo.minY} - {tileRangeInfo.maxY}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600">瓦片总数:</span>
                        <span className="font-medium">{tileRangeInfo.tileCount}</span>
                      </div>
                    </>
                  )}
                  <p className="text-xs text-slate-500 break-words">{tileRangeInfo.message}</p>
                </>
              ) : (
                <p className="text-sm text-slate-500">正在获取瓦片信息...</p>
              )}
            </CardContent>
          </Card>
        </div>
        
        {/* 地图显示区域 */}
        <div className="xl:col-span-3">
          <Card className="shadow-sm border-0 bg-white/70 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Layers className="h-5 w-5 text-green-500" />
                地图预览
                <span className="text-sm text-slate-500 ml-auto">
                  缩放: {zoom} | 中心: [{center[0].toFixed(4)}, {center[1].toFixed(4)}]
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div 
                ref={mapElementRef}
                className="w-full h-[600px] rounded-b-lg relative overflow-hidden"
                style={{ 
                  minHeight: '600px',
                  touchAction: 'none' // 允许OpenLayers处理触摸事件
                }}
              />
            </CardContent>
          </Card>
        </div>
      </div>
      
      {/* 消息提示 */}
      {error && (
        <Alert className="mt-6 border-red-200 bg-red-50">
          <AlertCircle className="h-4 w-4 text-red-600" />
          <AlertDescription className="text-red-800">{error}</AlertDescription>
        </Alert>
      )}
      
      {success && (
        <Alert className="mt-6 border-green-200 bg-green-50">
          <Info className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-800">{success}</AlertDescription>
        </Alert>
      )}
    </div>
  )
}