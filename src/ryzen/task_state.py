"""
Task State Management
======================
"""
from dataclasses import dataclass, field
from typing import List, Dict, Any, Optional
from enum import Enum
from datetime import datetime
import uuid


class TaskStatus(Enum):
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"
    PAUSED = "paused"
    CANCELLED = "cancelled"
    WAITING = "waiting"


class TaskPriority(Enum):
    LOW = 0
    NORMAL = 1
    HIGH = 2
    CRITICAL = 3


@dataclass
class TaskState:
    """Complete task state"""
    id: str = None
    name: str = ""
    description: str = ""
    status: TaskStatus = TaskStatus.PENDING
    priority: int = 0
    progress: float = 0.0
    current_step: int = 0
    total_steps: int = 0
    created_at: datetime = None
    updated_at: datetime = None
    started_at: datetime = None
    completed_at: datetime = None
    error: str = ""
    result: Any = None
    metadata: Dict = None
    parent_id: Optional[str] = None
    children: List[str] = None
    tags: List[str] = None
    checkpoint: Optional[str] = None
    
    def __post_init__(self):
        if self.id is None:
            self.id = str(uuid.uuid4())[:8]
        if self.created_at is None:
            self.created_at = datetime.now()
        if self.updated_at is None:
            self.updated_at = datetime.now()
        if self.metadata is None:
            self.metadata = {}
        if self.children is None:
            self.children = []
        if self.tags is None:
            self.tags = []
    
    def update_progress(self, progress: float, step: int = None):
        self.progress = max(0.0, min(1.0, progress))
        if step is not None:
            self.current_step = step
        self.updated_at = datetime.now()
    
    def mark_running(self):
        self.status = TaskStatus.RUNNING
        if self.started_at is None:
            self.started_at = datetime.now()
        self.updated_at = datetime.now()
    
    def mark_completed(self, result: Any = None):
        self.status = TaskStatus.COMPLETED
        self.progress = 1.0
        self.completed_at = datetime.now()
        self.result = result
        self.updated_at = datetime.now()
    
    def mark_failed(self, error: str):
        self.status = TaskStatus.FAILED
        self.error = error
        self.updated_at = datetime.now()
    
    def mark_paused(self):
        self.status = TaskStatus.PAUSED
        self.updated_at = datetime.now()
    
    def add_child(self, child_id: str):
        if self.children is None:
            self.children = []
        if child_id not in self.children:
            self.children.append(child_id)
    
    def add_tag(self, tag: str):
        if self.tags is None:
            self.tags = []
        if tag not in self.tags:
            self.tags.append(tag)


@dataclass
class TaskStatusInfo:
    """Lightweight task status for display"""
    id: str
    name: str
    status: TaskStatus
    progress: float
    current_step: int
    total_steps: int
    error: str = ""
    current_action: str = ""


class TaskStateManager:
    """Manages task states"""
    
    def __init__(self):
        self._tasks: Dict[str, TaskState] = {}
        self._index: Dict[str, List[str]] = {
            "pending": [],
            "running": [],
            "completed": [],
            "failed": [],
            "paused": [],
            "cancelled": []
        }
    
    def create(self, task: TaskState) -> TaskState:
        self._tasks[task.id] = task
        self._index[task.status.value].append(task.id)
        return task
    
    def get(self, task_id: str) -> Optional[TaskState]:
        return self._tasks.get(task_id)
    
    def update(self, task: TaskState):
        old_status = self._tasks.get(task.id)
        if old_status:
            if old_status.id in self._index[old_status.status.value]:
                self._index[old_status.status.value].remove(old_status.id)
        
        self._tasks[task.id] = task
        self._index[task.status.value].append(task.id)
    
    def get_by_status(self, status: TaskStatus) -> List[TaskState]:
        return [self._tasks[tid] for tid in self._index.get(status.value, [])]
    
    def get_all(self) -> List[TaskState]:
        return list(self._tasks.values())
    
    def get_by_parent(self, parent_id: str) -> List[TaskState]:
        return [t for t in self._tasks.values() if t.parent_id == parent_id]
    
    def delete(self, task_id: str) -> bool:
        task = self._tasks.pop(task_id, None)
        if task:
            if task.id in self._index[task.status.value]:
                self._index[task.status.value].remove(task.id)
            return True
        return False


# Global task state manager
task_state_manager = None


def get_task_state_manager():
    global task_state_manager
    if task_state_manager is None:
        from .task_state import TaskStateManager
        return TaskStateManager()
    return task_state_manager