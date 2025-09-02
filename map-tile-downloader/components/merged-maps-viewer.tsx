"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Loader2, Map, Eye, RefreshCw, Download, Trash2, AlertCircle } from "lucide-react"
import Image from "next/image"

// 定义拼接地图信息接口
interface MergedMapInfo {
  filename: string
  path: string
  size?: number
  lastModified?: number
  displayName?: string
  mapType?: string
  zoom?: number
  format?: string
}

export function MergedMapsViewer() {
  // 状态管理
  const [mergedMaps, setMergedMaps] = useState<MergedMapInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedMap, setSelectedMap] = useState<string | null>(null)
  const [imageLoading, setImageLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  
  // 获取已拼接的地图列表
  const fetchMergedMaps = async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch('/api/preview/merged-maps')
      if (!response.ok) {
        throw new Error(`获取拼接地图列表失败: ${response.status}`)
      }
      
      const paths: string[] = await response.json()
      
      // 解析文件名信息
      const mapInfos: MergedMapInfo[] = paths.map(path => {
        const filename = path.split('/').pop() || path
        return {
          filename,
          path,
          displayName: parseDisplayName(filename),
          ...parseFileInfo(filename)
        }
      })
      
      setMergedMaps(mapInfos)
    } catch (err) {
      setError(err instanceof Error ? err.message : "获取拼接地图列表失败")
      setMergedMaps([])
    } finally {
      setLoading(false)
    }
  }
  
  // 刷新列表
  const handleRefresh = async () => {
    setRefreshing(true)
    await fetchMergedMaps()
    setRefreshing(false)
  }
  
  // 解析文件名中的信息
  const parseFileInfo = (filename: string) => {
    // 文件名格式: merged_mapType_zZoom_xMin-Max_yMin-Max_timestamp.format
    const regex = /merged_([^_]+)_z(\\d+)_x([\\d-]+)_y([\\d-]+)_\\d+\\.(\\w+)/
    const match = filename.match(regex)
    
    if (match) {
      return {
        mapType: match[1],
        zoom: parseInt(match[2]),
        format: match[5]
      }
    }
    
    return {}
  }
  
  // 生成显示名称
  const parseDisplayName = (filename: string) => {
    const info = parseFileInfo(filename)
    if (info.mapType && info.zoom !== undefined) {
      const mapTypeNames: { [key: string]: string } = {
        'openstreetmap': 'OpenStreetMap',
        'google': 'Google Maps',
        'bing': 'Bing Maps',
        'tianditu': '天地图-矢量',
        'tianditu_img': '天地图-影像',
        'tianditu_ter': '天地图-地形',
        'tianditu_vec_c': '天地图-矢量(中国)',
        'tianditu_img_c': '天地图-影像(中国)',
        'tianditu_ter_c': '天地图-地形(中国)'
      }
      
      const mapName = mapTypeNames[info.mapType] || info.mapType
      return `${mapName} (级别${info.zoom})`
    }
    
    return filename.replace(/\.[^/.]+$/, "") // 移除扩展名
  }
  
  // 下载拼接后的地图
  const handleDownload = (map: MergedMapInfo) => {
    const link = document.createElement('a')
    link.href = `/api/preview/merged-image?path=${encodeURIComponent(map.path)}`
    link.download = map.filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }
  
  // 预览图片
  const handlePreview = (path: string) => {
    setImageLoading(true)
    setSelectedMap(path)
    // 图片加载完成后会自动设置loading为false
  }
  
  // 组件挂载时获取列表
  useEffect(() => {
    fetchMergedMaps()
  }, [])
  
  // 格式化文件大小
  const formatFileSize = (bytes?: number) => {
    if (!bytes) return '未知'
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }
  
  // 格式化时间
  const formatTime = (timestamp?: number) => {
    if (!timestamp) return '未知'
    return new Date(timestamp).toLocaleString('zh-CN')
  }
  
  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 bg-green-500 rounded-lg">
            <Map className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-slate-800">拼接地图查看</h1>
        </div>
        <p className="text-slate-600">查看和下载已拼接的地图图像</p>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 地图列表 */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="shadow-sm border-0 bg-white/70 backdrop-blur-sm">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Map className="h-5 w-5 text-green-500" />
                  拼接地图列表 ({mergedMaps.length})
                </CardTitle>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRefresh}
                  disabled={refreshing}
                >
                  {refreshing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  刷新
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin mr-2" />
                  <span className="text-slate-600">加载中...</span>
                </div>
              ) : error ? (
                <Alert className="border-red-200 bg-red-50">
                  <AlertCircle className="h-4 w-4 text-red-600" />
                  <AlertDescription className="text-red-800">{error}</AlertDescription>
                </Alert>
              ) : mergedMaps.length === 0 ? (
                <div className="text-center py-8">
                  <Map className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-500">暂无拼接地图</p>
                  <p className="text-sm text-slate-400 mt-1">请先使用瓦片拼接功能创建地图</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {mergedMaps.map((map, index) => (
                    <div
                      key={index}
                      className={`border rounded-lg p-4 transition-colors ${
                        selectedMap === map.path 
                          ? 'border-green-300 bg-green-50' 
                          : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-medium text-slate-900 truncate">
                            {map.displayName}
                          </h3>
                          <p className="text-sm text-slate-500 mt-1 truncate">
                            {map.filename}
                          </p>
                          
                          <div className="flex items-center gap-2 mt-2">
                            {map.mapType && (
                              <Badge variant="secondary" className="text-xs">
                                {map.mapType}
                              </Badge>
                            )}
                            {map.zoom !== undefined && (
                              <Badge variant="outline" className="text-xs">
                                缩放 {map.zoom}
                              </Badge>
                            )}
                            {map.format && (
                              <Badge variant="outline" className="text-xs">
                                {map.format.toUpperCase()}
                              </Badge>
                            )}
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-2 ml-4">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handlePreview(map.path)}
                            disabled={imageLoading && selectedMap === map.path}
                          >
                            {imageLoading && selectedMap === map.path ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                            预览
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDownload(map)}
                          >
                            <Download className="h-4 w-4" />
                            下载
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
        
        {/* 预览面板 */}
        <div className="space-y-6">
          <Card className="shadow-sm border-0 bg-white/70 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="text-lg">地图预览</CardTitle>
            </CardHeader>
            <CardContent>
              {selectedMap ? (
                <div className="space-y-4">
                  <div className="relative aspect-square bg-slate-100 rounded-lg overflow-hidden">
                    {imageLoading && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
                      </div>
                    )}
                    <img
                      src={`/api/preview/merged-image?path=${encodeURIComponent(selectedMap)}`}
                      alt="拼接地图预览"
                      className="w-full h-full object-contain"
                      onLoad={() => setImageLoading(false)}
                      onError={() => setImageLoading(false)}
                      style={{ display: imageLoading ? 'none' : 'block' }}
                    />
                  </div>
                  
                  <div className="text-center">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const map = mergedMaps.find(m => m.path === selectedMap)
                        if (map) handleDownload(map)
                      }}
                    >
                      <Download className="h-4 w-4 mr-2" />
                      下载原图
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="aspect-square bg-slate-100 rounded-lg flex items-center justify-center">
                  <div className="text-center text-slate-500">
                    <Map className="h-8 w-8 mx-auto mb-2" />
                    <p className="text-sm">选择一个地图进行预览</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
          
          {/* 预览信息 */}
          {selectedMap && (
            <Card className="shadow-sm border-0 bg-white/70 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-lg">地图信息</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {(() => {
                  const map = mergedMaps.find(m => m.path === selectedMap)
                  if (!map) return null
                  
                  return (
                    <>
                      <div className="flex justify-between">
                        <span className="text-slate-600">文件名:</span>
                        <span className="font-medium truncate ml-2">{map.filename}</span>
                      </div>
                      {map.mapType && (
                        <div className="flex justify-between">
                          <span className="text-slate-600">地图类型:</span>
                          <span className="font-medium">{map.mapType}</span>
                        </div>
                      )}
                      {map.zoom !== undefined && (
                        <div className="flex justify-between">
                          <span className="text-slate-600">缩放级别:</span>
                          <span className="font-medium">{map.zoom}</span>
                        </div>
                      )}
                      {map.format && (
                        <div className="flex justify-between">
                          <span className="text-slate-600">图片格式:</span>
                          <span className="font-medium">{map.format.toUpperCase()}</span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span className="text-slate-600">文件路径:</span>
                        <span className="font-medium truncate ml-2">{map.path}</span>
                      </div>
                    </>
                  )
                })()
                }
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}