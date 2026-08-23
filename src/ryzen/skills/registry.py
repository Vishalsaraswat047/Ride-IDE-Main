"""
RYZEN Base Skill
=================
"""
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Any
import uuid
import inspect


@dataclass
class Skill:
    """Skill metadata and configuration"""
    id: str
    name: str
    description: str
    version: str = "1.0.0"
    category: str = "general"
    inputs: Dict = None
    outputs: Dict = None
    permissions: List[str] = None
    dependencies: List[str] = None
    version_compatibility: str = ">=1.0.0"
    
    def __post_init__(self):
        if self.inputs is None:
            self.inputs = {}
        if self.outputs is None:
            self.outputs = {}
        if self.permissions is None:
            self.permissions = []
        if self.dependencies is None:
            self.dependencies = []


class BaseSkill(ABC):
    """Base class for all skills"""
    
    def __init__(self, config: Dict = None):
        self.config = config or {}
        self.initialized = False
    
    @property
    @abstractmethod
    def skill_id(self) -> str:
        """Unique skill identifier"""
        pass
    
    @property
    @abstractmethod
    def name(self) -> str:
        """Human-readable name"""
        pass
    
    @property
    @abstractmethod
    def description(self) -> str:
        """Skill description"""
        pass
    
    @abstractmethod
    async def initialize(self, config: Dict = None) -> bool:
        """Initialize skill resources"""
        pass
    
    @abstractmethod
    async def execute(self, params: Dict, context: Dict = None) -> Dict:
        """Execute skill with given parameters"""
        pass
    
    @abstractmethod
    async def validate(self, params: Dict) -> bool:
        """Validate input parameters"""
        pass
    
    async def cleanup(self):
        """Cleanup resources"""
        pass
    
    def get_schema(self) -> Dict:
        """Return skill schema for registration"""
        return {
            "id": self.skill_id,
            "name": self.name,
            "description": self.description,
            "parameters": self.get_input_schema(),
            "outputs": self.get_output_schema(),
        }
    
    def get_input_schema(self) -> Dict:
        """Return JSON schema for inputs"""
        return {}
    
    def get_output_schema(self) -> Dict:
        """Return JSON schema for outputs"""
        return {}


class SkillRegistry:
    """Registry for managing skills"""
    
    def __init__(self):
        self._skills: Dict[str, BaseSkill] = {}
        self._categories: Dict[str, List[str]] = {}
    
    def register(self, skill) -> bool:
        """Register a skill"""
        if skill.skill_id in self._skills:
            return False
        
        self._skills[skill.skill_id] = skill
        
        # Categorize
        category = getattr(skill, 'category', 'general')
        if category not in self._categories:
            self._categories[category] = []
        self._categories[category].append(skill.skill_id)
        
        return True
    
    def unregister(self, skill_id: str) -> bool:
        """Unregister a skill"""
        if skill_id not in self._skills:
            return False
        
        skill = self._skills.pop(skill_id)
        
        # Remove from category
        category = getattr(skill, 'category', 'general')
        if category in self._categories:
            self._categories[category] = [
                sid for sid in self._categories[category] if sid != skill_id
            ]
        
        return True
    
    def get(self, skill_id: str):
        """Get skill by ID"""
        return self._skills.get(skill_id)
    
    def get_by_category(self, category: str):
        """Get all skills in a category"""
        skill_ids = self._categories.get(category, [])
        return [self._skills[sid] for sid in skill_ids if sid in self._skills]
    
    def list_skills(self) -> List[Dict]:
        """List all registered skills"""
        return [skill.get_schema() for skill in self._skills.values()]
    
    def get_by_capability(self, capability: str):
        """Find skills by capability"""
        return []


# Global registry instance
skill_registry = None


def get_skill_registry():
    """Get global skill registry"""
    global skill_registry
    if skill_registry is None:
        from .registry import SkillRegistry
        return SkillRegistry()
    return skill_registry