"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Folder, FileImage, ChevronLeft, Home, Eye, RefreshCw, Puzzle, Map, MapPin } from "lucide-react"
import { TileMerger } from "./tile-merger"
import { MergedMapsViewer } from "./merged-maps-viewer"
import { OpenLayersTilePreview } from "./openlayers-tile-preview"

// 定义文件类型
interface FileItem {
  name: string
  isDirectory: boolean
}

export function TilePreview() {
  // 当前路径
  const [currentPath, setCurrentPath] = useState("")
  // 文件列表
  const [files, setFiles] = useState<FileItem[]>([])
  // 当前预览的图片路径
  const [previewImage, setPreviewImage] = useState<string | null>(null)
  // 加载状态
  const [loading, setLoading] = useState(false)
  // 错误信息
  const [error, setError] = useState<string | null>(null)
  // 根目录路径
  const [rootPath, setRootPath] = useState<string>("")
  // 新根目录路径输入
  const [newRootPath, setNewRootPath] = useState<string>("")

  // 获取当前根目录
  const fetchRootPath = async () => {
    try {
      const response = await fetch(`/api/preview/root`)
      if (!response.ok) {
        throw new Error(`Failed to fetch root path: ${response.status}`)
      }
      const path: string = await response.text()
      setRootPath(path)
      setNewRootPath(path)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch root path")
    }
  }

  // 设置新的根目录
  const setNewRoot = async () => {
    if (!newRootPath.trim()) {
      setError("请输入有效的路径")
      return
    }

    try {
      const response = await fetch(`/api/preview/root`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ path: newRootPath }),
      })

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`Failed to set root path: ${errorText}`)
      }

      setRootPath(newRootPath)
      // 重置当前路径并重新加载文件列表
      setCurrentPath("")
      fetchFiles("")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to set root path")
    }
  }

  // 获取文件列表
  const fetchFiles = async (path: string = "") => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch(`/api/preview/files?path=${encodeURIComponent(path)}`)
      if (!response.ok) {
        throw new Error(`Failed to fetch files: ${response.status}`)
      }
      const data: string[] = await response.json()
      
      // 转换为FileItem数组
      const fileItems: FileItem[] = data.map(name => ({
        name,
        isDirectory: name.endsWith("/")
      }))
      
      setFiles(fileItems)
      setCurrentPath(path)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch files")
      setFiles([])
    } finally {
      setLoading(false)
    }
  }

  // 预览图片
  const previewTile = (path: string) => {
    // 构造图片URL
    const imageUrl = `/api/preview/tile?path=${encodeURIComponent(path)}`
    setPreviewImage(imageUrl)
  }

  // 导航到指定目录
  const navigateTo = (path: string) => {
    setPreviewImage(null)
    fetchFiles(path)
  }

  // 返回上一级目录
  const goBack = () => {
    const parts = currentPath.split("/").filter(p => p)
    if (parts.length > 0) {
      parts.pop()
      const parentPath = parts.join("/")
      navigateTo(parentPath)
    } else {
      navigateTo("")
    }
  }

  // 返回根目录
  const goHome = () => {
    navigateTo("")
  }

  // 刷新文件列表
  const refreshFiles = () => {
    fetchFiles(currentPath)
  }

  // 组件挂载时获取根目录和文件列表
  useEffect(() => {
    fetchRootPath()
    fetchFiles()
  }, [])

  // 构建面包屑路径
  const buildBreadcrumb = () => {
    const parts = currentPath.split("/").filter(p => p)
    const breadcrumbs = []
    
    breadcrumbs.push(
      <button 
        key="root" 
        onClick={goHome}
        className="text-blue-600 hover:underline"
      >
        根目录
      </button>
    )
    
    let pathSoFar = ""
    parts.forEach((part, index) => {
      pathSoFar += (index > 0 ? "/" : "") + part
      breadcrumbs.push(
        <span key={`sep-${index}`} className="mx-2">/</span>
      )
      if (index === parts.length - 1) {
        breadcrumbs.push(
          <span key={`part-${index}`} className="text-gray-500">
            {part}
          </span>
        )
      } else {
        breadcrumbs.push(
          <button 
            key={`part-${index}`}
            onClick={() => navigateTo(pathSoFar)}
            className="text-blue-600 hover:underline"
          >
            {part}
          </button>
        )
      }
    })
    
    return breadcrumbs
  }

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 bg-blue-500 rounded-lg">
            <Eye className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-slate-800">瓦片管理</h1>
        </div>
        <p className="text-slate-600">浏览、预览和拼接已下载的地图瓦片</p>
      </div>

      <Tabs defaultValue="preview" className="w-full">
        <TabsList className="grid w-full grid-cols-4 mb-6">
          <TabsTrigger value="preview" className="flex items-center gap-2">
            <Eye className="h-4 w-4" />
            文件预览
          </TabsTrigger>
          <TabsTrigger value="mapview" className="flex items-center gap-2">
            <MapPin className="h-4 w-4" />
            地图预览
          </TabsTrigger>
          <TabsTrigger value="merge" className="flex items-center gap-2">
            <Puzzle className="h-4 w-4" />
            瓦片拼接
          </TabsTrigger>
          <TabsTrigger value="merged" className="flex items-center gap-2">
            <Map className="h-4 w-4" />
            拼接地图
          </TabsTrigger>
        </TabsList>

        <TabsContent value="preview">
          {/* 文件浏览和图片预览功能 */}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 文件浏览器 */}
        <div className="lg:col-span-2 space-y-6">
          {/* 根目录设置 */}
          <Card className="shadow-sm border-0 bg-white/70 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Folder className="h-5 w-5 text-blue-500" />
                根目录设置
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2">
                <Input
                  value={newRootPath}
                  onChange={(e) => setNewRootPath(e.target.value)}
                  placeholder="请输入瓦片文件根目录路径"
                  className="flex-1"
                />
                <Button onClick={setNewRoot} variant="outline">
                  设置
                </Button>
                <Button onClick={fetchRootPath} variant="outline">
                  <RefreshCw className="h-4 w-4" />
                </Button>
              </div>
              {rootPath && (
                <p className="text-sm text-slate-500 mt-2">
                  当前根目录: {rootPath}
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="shadow-sm border-0 bg-white/70 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Folder className="h-5 w-5 text-blue-500" />
                文件浏览器
              </CardTitle>
            </CardHeader>
            <CardContent>
              {/* 面包屑导航 */}
              <div className="flex items-center mb-4 p-2 bg-slate-50 rounded">
                <Button 
                  onClick={goBack}
                  variant="outline"
                  size="sm"
                  className="mr-2"
                  disabled={currentPath === ""}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button 
                  onClick={goHome}
                  variant="outline"
                  size="sm"
                  className="mr-2"
                >
                  <Home className="h-4 w-4" />
                </Button>
                <Button 
                  onClick={refreshFiles}
                  variant="outline"
                  size="sm"
                  className="mr-2"
                >
                  <RefreshCw className="h-4 w-4" />
                </Button>
                <div className="flex flex-wrap items-center text-sm">
                  {buildBreadcrumb()}
                </div>
              </div>

              {/* 文件列表 */}
              <div className="border rounded-lg bg-white">
                {loading ? (
                  <div className="p-4 text-center text-slate-500">加载中...</div>
                ) : error ? (
                  <div className="p-4 text-center text-red-500">错误: {error}</div>
                ) : files.length === 0 ? (
                  <div className="p-4 text-center text-slate-500">该目录为空</div>
                ) : (
                  <div className="divide-y">
                    {files.map((file) => (
                      <div 
                        key={file.name}
                        className="flex items-center p-3 hover:bg-slate-50 cursor-pointer"
                        onClick={() => {
                          if (file.isDirectory) {
                            // 导航到子目录
                            const newPath = currentPath ? `${currentPath}/${file.name.slice(0, -1)}` : file.name.slice(0, -1)
                            navigateTo(newPath)
                          } else {
                            // 预览图片
                            const imagePath = currentPath ? `${currentPath}/${file.name}` : file.name
                            previewTile(imagePath)
                          }
                        }}
                      >
                        {file.isDirectory ? (
                          <Folder className="h-5 w-5 text-blue-500 mr-2" />
                        ) : (
                          <FileImage className="h-5 w-5 text-green-500 mr-2" />
                        )}
                        <span className="flex-1">{file.name}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 预览面板 */}
        <div className="space-y-6">
          <Card className="shadow-sm border-0 bg-white/70 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="text-lg">瓦片预览</CardTitle>
            </CardHeader>
            <CardContent>
              {previewImage ? (
                <div className="flex flex-col items-center">
                  <img 
                    src={previewImage} 
                    alt="Tile preview" 
                    className="max-w-full max-h-[400px] border rounded-lg object-contain"
                  />
                  <p className="mt-2 text-sm text-slate-500">点击文件列表中的图片文件进行预览</p>
                </div>
              ) : (
                <div className="aspect-square bg-slate-100 rounded-lg flex items-center justify-center">
                  <div className="text-center text-slate-500">
                    <FileImage className="h-8 w-8 mx-auto mb-2" />
                    <p className="text-sm">选择一个瓦片文件进行预览</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 预览信息 */}
          <Card className="shadow-sm border-0 bg-white/70 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="text-lg">预览信息</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">当前路径:</span>
                <span className="font-medium truncate ml-2">{currentPath || "/"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">根目录:</span>
                <span className="font-medium truncate ml-2">{rootPath}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">文件数量:</span>
                <span className="font-medium">{files.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">预览状态:</span>
                <span className="font-medium">
                  {previewImage ? "已选择图片" : "未选择图片"}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
        </TabsContent>

        <TabsContent value="mapview">
          {/* OpenLayers地图预览功能 */}
          <OpenLayersTilePreview />
        </TabsContent>

        <TabsContent value="merge">
          {/* 瓦片拼接功能 */}
          <TileMerger />
        </TabsContent>

        <TabsContent value="merged">
          {/* 已拼接地图查看 */}
          <MergedMapsViewer />
        </TabsContent>
      </Tabs>
    </div>
  )
}