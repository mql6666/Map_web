"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Progress } from "@/components/ui/progress"
import { Loader2, MapPin, Download, Puzzle, AlertCircle, CheckCircle, RefreshCw } from "lucide-react"

// 地图类型选项
const MAP_TYPES = [
  { value: "openstreetmap", label: "OpenStreetMap" },
  { value: "google", label: "Google Maps" },
  { value: "bing", label: "Bing Maps" },
  { value: "tianditu", label: "天地图 - 矢量" }, // 后端会自动映射到tianditu_vec
  { value: "tianditu_vec", label: "天地图 - 矢量(直接)" }, // 直接使用存储目录名
  { value: "tianditu_img", label: "天地图 - 影像" },
  { value: "tianditu_ter", label: "天地图 - 地形" },
  { value: "tianditu_vec_c", label: "天地图 - 矢量(中国)" },
  { value: "tianditu_img_c", label: "天地图 - 影像(中国)" },
  { value: "tianditu_ter_c", label: "天地图 - 地形(中国)" }
]

// 输出格式选项
const OUTPUT_FORMATS = [
  { value: "png", label: "PNG (推荐)" },
  { value: "jpg", label: "JPG" }
]

// 拼接模式选项
const MERGE_MODES = [
  { value: "SINGLE_ZOOM", label: "单缩放级别拼接" },
  { value: "MULTI_ZOOM", label: "多缩放级别拼接" },
  { value: "FULL_FOLDER", label: "整个文件夹拼接" }
]

// 定义接口类型
interface TileRangeInfo {
  available: boolean
  message: string
  minX?: number
  maxX?: number
  minY?: number
  maxY?: number
  tileCount?: number
}

interface MergeResult {
  success: boolean
  message: string
  outputPath?: string
  imageWidth?: number
  imageHeight?: number
  tileCount?: number
  mergeMode?: string
  outputPaths?: string[]
  zoomLevelStats?: Record<number, TileRangeInfo>
}

interface MergeRequest {
  mapType: string
  zoom?: number
  minZoom?: number
  maxZoom?: number
  minX?: number
  maxX?: number
  minY?: number
  maxY?: number
  outputFormat: string
  tileSize: number
  mergeMode: string
  autoDetectRange?: boolean
}

export function TileMerger() {
  // 表单状态
  const [mapType, setMapType] = useState("openstreetmap")
  const [mergeMode, setMergeMode] = useState("SINGLE_ZOOM")
  const [zoom, setZoom] = useState(10)
  const [minZoom, setMinZoom] = useState(8)
  const [maxZoom, setMaxZoom] = useState(12)
  const [minX, setMinX] = useState(0)
  const [maxX, setMaxX] = useState(10)
  const [minY, setMinY] = useState(0)
  const [maxY, setMaxY] = useState(10)
  const [outputFormat, setOutputFormat] = useState("png")
  const [tileSize, setTileSize] = useState(256)
  
  // 界面状态
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [tileRangeInfo, setTileRangeInfo] = useState<TileRangeInfo | null>(null)
  const [fullFolderInfo, setFullFolderInfo] = useState<Record<number, TileRangeInfo> | null>(null)
  const [mergeResult, setMergeResult] = useState<MergeResult | null>(null)
  const [rangeLoading, setRangeLoading] = useState(false)
  
  // 获取瓦片范围信息
  const fetchTileRange = async () => {
    if (!mapType || (mergeMode === "SINGLE_ZOOM" && zoom < 0)) return
    
    setRangeLoading(true)
    setError(null)
    try {
      if (mergeMode === "FULL_FOLDER") {
        // 获取整个文件夹的范围信息
        const response = await fetch(`/api/preview/full-folder-range?mapType=${encodeURIComponent(mapType)}`)
        if (!response.ok) {
          throw new Error(`获取文件夹范围失败: ${response.status}`)
        }
        const data: Record<number, TileRangeInfo> = await response.json()
        setFullFolderInfo(data)
        
        // 设置缩放级别范围
        const zoomLevels = Object.keys(data).map(Number)
        if (zoomLevels.length > 0) {
          setMinZoom(Math.min(...zoomLevels))
          setMaxZoom(Math.max(...zoomLevels))
        }
      } else {
        // 获取单个缩放级别的范围信息
        const response = await fetch(`/api/preview/tile-range?mapType=${encodeURIComponent(mapType)}&zoom=${zoom}`)
        if (!response.ok) {
          throw new Error(`获取瓦片范围失败: ${response.status}`)
        }
        const data: TileRangeInfo = await response.json()
        setTileRangeInfo(data)
        
        // 如果有可用的瓦片，自动设置范围
        if (data.available && data.minX !== undefined) {
          setMinX(data.minX!)
          setMaxX(Math.min(data.maxX!, data.minX! + 50)) // 限制最大范围
          setMinY(data.minY!)
          setMaxY(Math.min(data.maxY!, data.minY! + 50)) // 限制最大范围
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "获取瓦片范围失败")
      setTileRangeInfo(null)
      setFullFolderInfo(null)
    } finally {
      setRangeLoading(false)
    }
  }
  
  // 当地图类型、拼接模式或缩放级别改变时，获取瓦片范围
  useEffect(() => {
    fetchTileRange()
  }, [mapType, mergeMode, zoom])
  
  // 执行瓦片拼接
  const handleMergeTiles = async () => {
    setLoading(true)
    setError(null)
    setSuccess(null)
    setMergeResult(null)
    
    try {
      // 验证参数
      if (minX > maxX || minY > maxY) {
        throw new Error("瓦片范围参数无效：最小值不能大于最大值")
      }
      
      const tilesX = maxX - minX + 1
      const tilesY = maxY - minY + 1
      const totalTiles = tilesX * tilesY
      
      if (totalTiles > 10000) {
        throw new Error(`瓦片数量过多 (${totalTiles})，请减小拼接范围 (最大支持10000个瓦片)`)
      }
      
      const imageSize = tilesX * tilesY * tileSize * tileSize
      if (imageSize > 100_000_000) {
        throw new Error("输出图像尺寸过大，请减小拼接范围或瓦片大小")
      }
      
      let request: MergeRequest
      let apiEndpoint: string
      
      if (mergeMode === "FULL_FOLDER") {
        // 整个文件夹拼接
        request = {
          mapType,
          outputFormat,
          tileSize,
          mergeMode: "FULL_FOLDER"
        }
        apiEndpoint = '/api/preview/merge-full-folder'
      } else if (mergeMode === "MULTI_ZOOM") {
        // 多级拼接
        if (minZoom > maxZoom) {
          throw new Error("最小缩放级别不能大于最大缩放级别")
        }
        
        request = {
          mapType,
          minZoom,
          maxZoom,
          outputFormat,
          tileSize,
          mergeMode: "MULTI_ZOOM"
        }
        apiEndpoint = '/api/preview/merge-tiles'
      } else {
        // 单级拼接
        // 验证参数
        if (minX > maxX || minY > maxY) {
          throw new Error("瓦片范围参数无效：最小值不能大于最大值")
        }
        
        const tilesX = maxX - minX + 1
        const tilesY = maxY - minY + 1
        const totalTiles = tilesX * tilesY
        
        if (totalTiles > 10000) {
          throw new Error(`瓦片数量过多 (${totalTiles})，请减小拼接范围 (最大支持一万个瓦片)`)
        }
        
        const imageSize = tilesX * tilesY * tileSize * tileSize
        if (imageSize > 100_000_000) {
          throw new Error("输出图像尺寸过大，请减小拼接范围或瓦片大小")
        }
        
        request = {
          mapType,
          zoom,
          minX,
          maxX,
          minY,
          maxY,
          outputFormat,
          tileSize,
          mergeMode: "SINGLE_ZOOM"
        }
        apiEndpoint = '/api/preview/merge-tiles'
      }
      
      const response = await fetch(apiEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      })
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: `HTTP ${response.status}` }))
        throw new Error(errorData.message || `拼接失败: ${response.status}`)
      }
      
      const result: MergeResult = await response.json()
      
      if (result.success) {
        let successMessage = "瓦片拼接成功！"
        
        if (result.mergeMode === "MULTI_ZOOM" || result.mergeMode === "FULL_FOLDER") {
          const fileCount = result.outputPaths?.length || 0
          successMessage = `拼接成功！生成了 ${fileCount} 个文件，总计 ${result.tileCount} 个瓦片`
        }
        
        setSuccess(successMessage)
        setMergeResult(result)
      } else {
        throw new Error(result.message)
      }
      
    } catch (err) {
      setError(err instanceof Error ? err.message : "拼接失败")
    } finally {
      setLoading(false)
    }
  }
  
  // 计算预估信息
  const getEstimatedInfo = () => {
    if (mergeMode === "FULL_FOLDER") {
      if (fullFolderInfo) {
        const totalTiles = Object.values(fullFolderInfo).reduce((sum, info) => sum + info.tileCount, 0)
        const zoomLevels = Object.keys(fullFolderInfo).length
        return {
          description: `${zoomLevels} 个缩放级别`,
          totalTiles,
          estimatedSize: Math.round(totalTiles * 50 / 1024) + " KB",
          outputFiles: zoomLevels
        }
      }
      return { description: "整个文件夹", totalTiles: 0, estimatedSize: "0 KB", outputFiles: 0 }
    } else if (mergeMode === "MULTI_ZOOM") {
      const zoomRange = maxZoom - minZoom + 1
      return {
        description: `${zoomRange} 个缩放级别 (${minZoom}-${maxZoom})`,
        totalTiles: "?",
        estimatedSize: "需扫描后计算",
        outputFiles: zoomRange
      }
    } else {
      const tilesX = maxX - minX + 1
      const tilesY = maxY - minY + 1
      const totalTiles = tilesX * tilesY
      const estimatedSize = Math.round(totalTiles * 50 / 1024)
      return {
        description: `${tilesX} × ${tilesY} 瓦片`,
        totalTiles,
        estimatedSize: estimatedSize + " KB",
        outputFiles: 1
      }
    }
  }
  
  const estimatedInfo = getEstimatedInfo()
  
  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 bg-purple-500 rounded-lg">
            <Puzzle className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-slate-800">瓦片拼接</h1>
        </div>
        <p className="text-slate-600">将已下载的地图瓦片拼接成完整的地图图像</p>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 拼接参数设置 */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="shadow-sm border-0 bg-white/70 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-5 w-5 text-purple-500" />
                拼接参数
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* 地图类型 */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="mapType">地图类型</Label>
                  <Select value={mapType} onValueChange={setMapType}>
                    <SelectTrigger>
                      <SelectValue placeholder="选择地图类型" />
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
                  <Label htmlFor="mergeMode">拼接模式</Label>
                  <Select value={mergeMode} onValueChange={setMergeMode}>
                    <SelectTrigger>
                      <SelectValue placeholder="选择拼接模式" />
                    </SelectTrigger>
                    <SelectContent>
                      {MERGE_MODES.map((mode) => (
                        <SelectItem key={mode.value} value={mode.value}>
                          {mode.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* 缩放级别设置 */}
              {mergeMode === "SINGLE_ZOOM" && (
                <div>
                  <Label htmlFor="zoom">缩放级别</Label>
                  <Input
                    id="zoom"
                    type="number"
                    min="0"
                    max="20"
                    value={zoom}
                    onChange={(e) => setZoom(parseInt(e.target.value) || 0)}
                  />
                </div>
              )}

              {mergeMode === "MULTI_ZOOM" && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="minZoom">最小缩放级别</Label>
                    <Input
                      id="minZoom"
                      type="number"
                      min="0"
                      max="20"
                      value={minZoom}
                      onChange={(e) => setMinZoom(parseInt(e.target.value) || 0)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="maxZoom">最大缩放级别</Label>
                    <Input
                      id="maxZoom"
                      type="number"
                      min="0"
                      max="20"
                      value={maxZoom}
                      onChange={(e) => setMaxZoom(parseInt(e.target.value) || 0)}
                    />
                  </div>
                </div>
              )}
              
              {/* 瓦片范围 - 只在单级拼接时显示 */}
              {mergeMode === "SINGLE_ZOOM" && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label>瓦片范围 (X, Y)</Label>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={fetchTileRange}
                      disabled={rangeLoading}
                    >
                      {rangeLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <RefreshCw className="h-4 w-4" />
                      )}
                      刷新范围
                    </Button>
                  </div>
                  
                  <div className="grid grid-cols-4 gap-2">
                    <div>
                      <Label htmlFor="minX" className="text-xs">最小X</Label>
                      <Input
                        id="minX"
                        type="number"
                        value={minX}
                        onChange={(e) => setMinX(parseInt(e.target.value) || 0)}
                      />
                    </div>
                    <div>
                      <Label htmlFor="maxX" className="text-xs">最大X</Label>
                      <Input
                        id="maxX"
                        type="number"
                        value={maxX}
                        onChange={(e) => setMaxX(parseInt(e.target.value) || 0)}
                      />
                    </div>
                    <div>
                      <Label htmlFor="minY" className="text-xs">最小Y</Label>
                      <Input
                        id="minY"
                        type="number"
                        value={minY}
                        onChange={(e) => setMinY(parseInt(e.target.value) || 0)}
                      />
                    </div>
                    <div>
                      <Label htmlFor="maxY" className="text-xs">最大Y</Label>
                      <Input
                        id="maxY"
                        type="number"
                        value={maxY}
                        onChange={(e) => setMaxY(parseInt(e.target.value) || 0)}
                      />
                    </div>
                  </div>
                </div>
              )}
              
              {/* 输出设置 */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="outputFormat">输出格式</Label>
                  <Select value={outputFormat} onValueChange={setOutputFormat}>
                    <SelectTrigger>
                      <SelectValue placeholder="选择输出格式" />
                    </SelectTrigger>
                    <SelectContent>
                      {OUTPUT_FORMATS.map((format) => (
                        <SelectItem key={format.value} value={format.value}>
                          {format.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <Label htmlFor="tileSize">瓦片大小</Label>
                  <Input
                    id="tileSize"
                    type="number"
                    min="128"
                    max="512"
                    step="64"
                    value={tileSize}
                    onChange={(e) => setTileSize(parseInt(e.target.value) || 256)}
                  />
                </div>
              </div>
              
              {/* 开始拼接按钮 */}
              <Button 
                onClick={handleMergeTiles} 
                disabled={loading || !tileRangeInfo?.available}
                className="w-full"
                size="lg"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    拼接中...
                  </>
                ) : (
                  <>
                    <Download className="mr-2 h-4 w-4" />
                    开始拼接
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>
        
        {/* 信息面板 */}
        <div className="space-y-6">
          {/* 瓦片范围信息 */}
          <Card className="shadow-sm border-0 bg-white/70 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="text-lg">瓦片信息</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {rangeLoading ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="h-5 w-5 animate-spin mr-2" />
                  <span className="text-sm text-slate-600">获取范围信息...</span>
                </div>
              ) : tileRangeInfo ? (
                <>
                  <div className="flex items-center gap-2">
                    {tileRangeInfo.available ? (
                      <CheckCircle className="h-4 w-4 text-green-500" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-orange-500" />
                    )}
                    <span className="text-sm font-medium">
                      {tileRangeInfo.available ? "瓦片可用" : "无可用瓦片"}
                    </span>
                  </div>
                  
                  {tileRangeInfo.available && (
                    <>
                      <div className="text-sm space-y-1">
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
                      </div>
                    </>
                  )}
                  
                  <p className="text-xs text-slate-500">{tileRangeInfo.message}</p>
                </>
              ) : (
                <p className="text-sm text-slate-500">请选择地图类型和缩放级别</p>
              )}
            </CardContent>
          </Card>
          
          {/* 预估信息 */}
          <Card className="shadow-sm border-0 bg-white/70 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="text-lg">拼接预估</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">拼接范围:</span>
                <span className="font-medium">{estimatedInfo.description}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">瓦片数量:</span>
                <span className="font-medium">{estimatedInfo.totalTiles} 个</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">预估大小:</span>
                <span className="font-medium">{estimatedInfo.estimatedSize}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">输出文件:</span>
                <span className="font-medium">{estimatedInfo.outputFiles} 个</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">格式:</span>
                <span className="font-medium">{outputFormat.toUpperCase()}</span>
              </div>
            </CardContent>
          </Card>
          
          {/* 拼接结果 */}
          {mergeResult && (
            <Card className="shadow-sm border-0 bg-white/70 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-lg">拼接结果</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">拼接模式:</span>
                  <span className="font-medium">
                    {mergeResult.mergeMode === "SINGLE_ZOOM" && "单级拼接"}
                    {mergeResult.mergeMode === "MULTI_ZOOM" && "多级拼接"}
                    {mergeResult.mergeMode === "FULL_FOLDER" && "整个文件夹"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">处理瓦片:</span>
                  <span className="font-medium">{mergeResult.tileCount} 个</span>
                </div>
                {mergeResult.mergeMode === "SINGLE_ZOOM" && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">图像尺寸:</span>
                    <span className="font-medium">{mergeResult.imageWidth} × {mergeResult.imageHeight}</span>
                  </div>
                )}
                {(mergeResult.mergeMode === "MULTI_ZOOM" || mergeResult.mergeMode === "FULL_FOLDER") && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">生成文件:</span>
                    <span className="font-medium">{mergeResult.outputPaths?.length || 0} 个</span>
                  </div>
                )}
                <div className="text-xs text-slate-500 break-all">
                  {mergeResult.mergeMode === "SINGLE_ZOOM" ? (
                    <span>输出文件: {mergeResult.outputPath?.split('/').pop()}</span>
                  ) : (
                    <div>
                      <span>输出文件夹: merged/</span>
                      {mergeResult.outputPaths && mergeResult.outputPaths.length > 0 && (
                        <div className="mt-1 max-h-20 overflow-y-auto">
                          {mergeResult.outputPaths.slice(0, 3).map((path, index) => (
                            <div key={index} className="text-xs">
                              {path.split('/').pop()}
                            </div>
                          ))}
                          {mergeResult.outputPaths.length > 3 && (
                            <div className="text-xs text-slate-400">
                              ...{mergeResult.outputPaths.length - 3} 个更多文件
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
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
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-800">{success}</AlertDescription>
        </Alert>
      )}
    </div>
  )
}