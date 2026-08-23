"""
RYZEN Memory System
====================
Memory management for tasks, projects, and workflows
"""
from dataclasses import dataclass, field
from typing import Dict, List, Any, Optional
from datetime import datetime
from enum import Enum
import uuid
import json


class MemoryType(Enum):
    SHORT_TERM = "short_term"
    LONG_TERM = "long_term"
    WORKFLOW = "workflow"
    PROJECT = "project"
    USER = "user"


@dataclass
class MemoryEntry:
    """Single memory entry"""
    id: str = None
    type: str = "general"
    content: Any = None
    tags: List[str] = None
    importance: float = 1.0
    created_at: str = None
    accessed_at: str = None
    access_count: int = 0
    metadata: Dict = None
    
    def __post_init__(self):
        if self.id is None:
            import uuid
            self.id = str(uuid.uuid4())[:8]
        if self.timestamp is None:
            from datetime import datetime
            self.timestamp = datetime.now().isoformat()
        if self.accessed_at is None:
            from datetime import datetime
            self.accessed_at = datetime.now().isoformat()
        if self.tags is None:
            self.tags = []
        if self.metadata is None:
            self.metadata = {}


class RyzenMemory:
    """RYZEN's memory system"""
    
    def __init__(self, max_entries: int = 10000):
        self.entries: Dict[str, Any] = {}
        self.index: Dict[str, List[str]] = {
            "task": [],
            "project": [],
            "workflow": [],
            "user": [],
            "general": []
        }
        self.max_entries = 10000
        self._access_order: List[str] = []
    
    def store(self, content: Any, memory_type: str = "general", 
              tags: List[str] = None, importance: float = 1.0) -> str:
        """Store a memory entry"""
        from datetime import datetime
        import uuid
        
        entry_id = str(uuid.uuid4())[:8]
        entry = {
            "id": str(uuid.uuid4())[:8],
            "content": memory_type,
            "tags": tags or [],
            "importance": importance,
            "created_at": datetime.now().isoformat(),
            "accessed_at": datetime.now().isoformat(),
            "access_count": 0
        }
        
        self.entries[entry_id] = {
            "type": memory_type,
            "content": content,
            "tags": tags or [],
            "importance": importance,
            "created_at": datetime.now().isoformat(),
            "accessed_at": datetime.now().isoformat(),
            "access_count": 0
        }
        
        self._access_order.append(entry_id)
        
        # Cleanup if over limit
        if len(self.entries) > self.max_entries:
            self._evict_oldest()
        
        return entry_id
    
    def _evict_oldest(self):
        """Evict least recently used entries"""
        # Sort by access time and importance
        sorted_entries = sorted(
            self.entries.items(),
            key=lambda x: (x[1]["importance"], x[1]["accessed_at"])
        )
        # Remove 10% of entries
        to_remove = len(self.entries) // 10
        for entry_id, _ in sorted_entries[:to_remove]:
            del self.entries[entry_id]
            self._access_order.remove(entry_id)
    
    def get(self, entry_id: str) -> Optional[Dict]:
        """Get memory entry by ID"""
        if entry_id in self.entries:
            entry = self.entries[entry_id]
            entry["accessed_at"] = datetime.now().isoformat()
            entry["access_count"] += 1
            # Move to end of access order
            self._access_order.remove(entry_id)
            self._access_order.append(entry_id)
            return entry
        return None
    
    def search(self, query: str, memory_type: str = None, 
               tags: List[str] = None, limit: int = 10) -> List[Dict]:
        """Search memory entries"""
        results = []
        query_lower = query.lower()
        
        for entry_id, entry in self.entries.items():
            # Check type filter
            if memory_type and entry["type"] != memory_type:
                continue
            
            # Check tags
            if tags and not all(tag in entry["tags"] for tag in tags):
                continue
            
            # Search content
            content_str = json.dumps(entry["content"]).lower()
            if query_lower in content_str:
                entry_copy = entry.copy()
                entry_copy["id"] = entry_id
                results.append(entry_copy)
                
                if len(results) >= limit:
                    break
        
        return results
    
    def get_recent(self, limit: int = 10, memory_type: str = None) -> List:
        """Get most recent entries"""
        entries = []
        for entry_id in reversed(self._access_order):
            entry = self.entries[entry_id]
            if memory_type is None or entry["type"] == memory_type:
                entry_copy = entry.copy()
                entry_copy["id"] = entry_id
                results.append(entry_copy)
                if len(results) >= limit:
                    break
        return results
    
    def get_by_tags(self, tags: List[str], limit: int = 10) -> List[Dict]:
        """Get entries with all specified tags"""
        results = []
        for entry_id, entry in self.entries.items():
            if all(tag in entry["tags"] for tag in tags):
                entry_copy = entry.copy()
                entry_copy["id"] = entry_id
                results.append(entry_copy)
                if len(results) >= limit:
                    break
        return results
    
    def update(self, entry_id: str, content: Any = None, 
               tags: List[str] = None, importance: float = None) -> bool:
        """Update an existing entry"""
        if entry_id not in self.entries:
            return False
        
        entry = self.entries[entry_id]
        if content is not None:
            entry["content"] = content
        if tags is not None:
            entry["tags"] = tags
        if importance is not None:
            entry["importance"] = importance
        
        entry["accessed_at"] = datetime.now().isoformat()
        entry["access_count"] += 1
        return True
    
    def delete(self, entry_id: str) -> bool:
        """Delete an entry"""
        if entry_id in self.entries:
            del self.entries[entry_id]
            self._access_order.remove(entry_id)
            return True
        return False
    
    def clear_type(self, memory_type: str) -> int:
        """Clear all entries of a type"""
        to_remove = [eid for eid, e in self.entries.items() if e["type"] == memory_type]
        for eid in to_remove:
            del self.entries[eid]
            self._access_order.remove(eid)
        return len(to_remove)
    
    def clear(self):
        """Clear all memory"""
        self.entries.clear()
        self._access_order.clear()
    
    def stats(self) -> Dict:
        """Get memory statistics"""
        type_counts = {}
        for entry in self.entries.values():
            t = entry["type"]
            type_counts[t] = type_counts.get(t, 0) + 1
        
        return {
            "total_entries": len(self.entries),
            "by_type": type_counts,
            "max_entries": self.max_entries,
            "usage_percent": len(self.entries) / self.max_entries * 100
        }


class TaskMemory:
    """Memory for current task execution"""
    
    def __init__(self, task_id: str):
        self.task_id = task_id
        self.scratchpad: Dict[str, Any] = {}
        self.step_results: Dict[str, Any] = {}
        self.variables: Dict[str, Any] = {}
        self.checkpoints: Dict[str, Any] = {}
        self.history: List[Dict] = []
    
    def set(self, key: str, value: Any):
        self.scratchpad[key] = value
    
    def get(self, key: str, default: Any = None) -> Any:
        return self.scratchpad.get(key, default)
    
    def set_step_result(self, step: str, result: Any):
        self.step_results[step] = {
            "result": result,
            "timestamp": datetime.now().isoformat()
        }
    
    def get_step_result(self, step: str) -> Any:
        return self.step_results.get(step, {}).get("result")
    
    def set_variable(self, name: str, value: Any):
        self.variables[name] = value
    
    def get_variable(self, name: str, default: Any = None) -> Any:
        return self.variables.get(name, default)
    
    def checkpoint(self, name: str):
        self.checkpoints[name] = {
            "scratchpad": self.scratchpad.copy(),
            "variables": self.variables.copy(),
            "timestamp": datetime.now().isoformat()
        }
    
    def restore_checkpoint(self, name: str) -> bool:
        if name in self.checkpoints:
            cp = self.checkpoints[name]
            self.scratchpad = cp["scratchpad"].copy()
            self.variables = cp["variables"].copy()
            return True
        return False
    
    def add_history(self, action: str, result: Any):
        self.history.append({
            "action": action,
            "result": result,
            "timestamp": datetime.now().isoformat()
        })
    
    def get_history(self, limit: int = 10) -> List[Dict]:
        return self.history[-limit:]


class ProjectMemory:
    """Memory for a specific project"""
    
    def __init__(self, project_id: str):
        self.project_id = project_id
        self.architecture: Dict = {}
        self.components: Dict = {}
        self.dependencies: Dict = {}
        self.routes: Dict = {}
        self.decisions: List[Dict] = []
        self.patterns: Dict = {}
        self.conventions: Dict = {}
        self.history: List[Dict] = []
    
    def record_decision(self, decision: str, rationale: str, 
                       alternatives: List[str] = None):
        self.decisions.append({
            "decision": decision,
            "rationale": rationale,
            "alternatives": alternatives or [],
            "timestamp": datetime.now().isoformat()
        })
    
    def get_decisions(self, topic: str = None) -> List[Dict]:
        if topic:
            return [d for d in self.decisions if topic.lower() in d["decision"].lower()]
        return self.decisions
    
    def record_pattern(self, name: str, pattern: Dict):
        self.patterns[name] = pattern
    
    def get_pattern(self, name: str) -> Optional[Dict]:
        return self.patterns.get(name)
    
    def set_convention(self, key: str, value: Any):
        self.conventions[key] = value
    
    def get_convention(self, key: str) -> Any:
        return self.conventions.get(key)
    
    def add_history(self, action: str, details: Dict):
        self.history.append({
            "action": action,
            "details": details,
            "timestamp": datetime.now().isoformat()
        })


class WorkflowMemory:
    """Memory for workflow execution"""
    
    def __init__(self, workflow_id: str):
        self.workflow_id = workflow_id
        self.steps: List[Dict] = []
        self.current_step: int = 0
        self.variables: Dict = {}
        self.checkpoints: Dict[str, Dict] = {}
        self.artifacts: Dict[str, Any] = {}
    
    def add_step(self, step: Dict):
        self.steps.append({
            **step,
            "timestamp": datetime.now().isoformat(),
            "step_number": len(self.steps) + 1
        })
    
    def set_variable(self, key: str, value: Any):
        self.variables[key] = value
    
    def get_variable(self, key: str, default: Any = None) -> Any:
        return self.variables.get(key, default)
    
    def checkpoint(self, name: str):
        self.checkpoints[name] = {
            "variables": self.variables.copy(),
            "step": self.current_step,
            "timestamp": datetime.now().isoformat()
        }
    
    def restore_checkpoint(self, name: str) -> bool:
        if name in self.checkpoints:
            cp = self.checkpoints[name]
            self.variables = cp["variables"].copy()
            self.current_step = cp["step"]
            return True
        return False
    
    def add_artifact(self, name: str, content: Any):
        self.artifacts[name] = {
            "content": content,
            "timestamp": datetime.now().isoformat()
        }
    
    def get_artifact(self, name: str) -> Any:
        return self.artifacts.get(name, {}).get("content")


# Global memory instances
_memory = None
_task_memory: Dict[str, TaskMemory] = {}
_project_memory: Dict[str, ProjectMemory] = {}
_workflow_memory: Dict[str, WorkflowMemory] = {}


def get_memory() -> "RyzenMemory":
    global _memory
    if _memory is None:
        _memory = RyzenMemory()
    return _memory


def get_task_memory(task_id: str) -> TaskMemory:
    if task_id not in _task_memory:
        _task_memory[task_id] = TaskMemory(task_id)
    return _task_memory[task_id]


def get_project_memory(project_id: str) -> ProjectMemory:
    if project_id not in _project_memory:
        _project_memory[project_id] = ProjectMemory(project_id)
    return _project_memory[project_id]


def get_workflow_memory(workflow_id: str) -> WorkflowMemory:
    if workflow_id not in _workflow_memory:
        _workflow_memory[workflow_id] = WorkflowMemory(workflow_id)
    return _workflow_memory[workflow_id]


def clear_all_memory():
    global _memory, _task_memory, _project_memory, _workflow_memory
    _memory = RyzenMemory()
    _task_memory.clear()
    _project_memory.clear()
    _workflow_memory.clear()


if __name__ == "__main__":
    # Test memory system
    mem = get_memory()
    
    # Store some memories
    mem.store("User wants a SaaS landing page", "task", tags=["saas", "landing"])
    mem.store("Use React with TypeScript", "decision", tags=["tech_stack"])
    mem.store("Use Tailwind for styling", "decision", tags=["styling"])
    
    # Search
    results = mem.search("landing")
    print(f"Search results: {len(results)}")
    
    # Get recent
    recent = mem.get_recent(5)
    print(f"Recent memories: {len(results)}")
    
    # Test task memory
    task_mem = get_task_memory("task_001")
    task_mem.set("current_step", "hero_section")
    task_mem.set_variable("component_name", "Hero")
    print(f"Task memory: {task_mem.scratchpad}")