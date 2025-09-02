// api.ts
const API_BASE_URL = '/api';

export interface TaskCreateEntity {
  url?: string;
  savePath: string;
  zoomList?: number[];
  polygon?: string;
  mapType: string;
  imgType?: string;
  tileName?: string;
  isMerge?: boolean;
  isCover: boolean;
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
  minZoom: number;
  maxZoom: number;
}

export interface TaskStatus {
  taskId: string;
  taskType: string;
  status: string;
  progress: number;
  message: string;
  entity: TaskCreateEntity;
}

// 创建下载任务
export async function createTask(taskData: TaskCreateEntity): Promise<string> {
  const response = await fetch(`${API_BASE_URL}/tasks`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(taskData),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to create task: ${errorText}`);
  }

  return response.text();
}

// 获取所有任务状态
export async function getTasks(): Promise<TaskStatus[]> {
  const response = await fetch(`${API_BASE_URL}/tasks`);
  
  if (!response.ok) {
    throw new Error('Failed to fetch tasks');
  }

  return response.json();
}

// 获取单个任务状态
export async function getTask(taskId: string): Promise<TaskStatus> {
  const response = await fetch(`${API_BASE_URL}/tasks/${taskId}`);
  
  if (!response.ok) {
    throw new Error('Failed to fetch task');
  }

  return response.json();
}

// 开始任务
export async function startTask(taskId: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/tasks/${taskId}/start`, {
    method: 'POST',
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to start task: ${errorText}`);
  }
}

// 暂停任务
export async function pauseTask(taskId: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/tasks/${taskId}/pause`, {
    method: 'POST',
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to pause task: ${errorText}`);
  }
}

// 取消任务
export async function cancelTask(taskId: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/tasks/${taskId}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to cancel task: ${errorText}`);
  }
}