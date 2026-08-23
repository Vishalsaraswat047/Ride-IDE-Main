"""
Observation Engine
===================
Observes and processes the results of actions
"""
from dataclasses import dataclass
from typing import Any, Dict, List, Optional
from enum import Enum
from datetime import datetime


class ObservationType(Enum):
    SUCCESS = "success"
    FAILURE = "failure"
    PARTIAL = "partial"
    ERROR = "error"
    WARNING = "warning"
    INFO = "info"


@dataclass
class Observation:
    """Single observation result"""
    type: ObservationType
    source: str  # "browser", "computer", "ride", "terminal", "code"
    action: str
    expected: str
    actual: Any
    timestamp: str = None
    details: Dict = None
    confidence: float = 1.0
    
    def __post_init__(self):
        if self.timestamp is None:
            self.timestamp = datetime.now().isoformat()
        if self.details is None:
            self.details = {}


class ObservationEngine:
    """Processes and analyzes observations from actions"""
    
    def __init__(self):
        self.observations: List = []
        self.handlers: Dict[str, callable] = {}
    
    def register_handler(self, source: str, handler: callable):
        """Register a custom observation handler"""
        self.handlers[source] = handler
    
    async def observe(self, action: str, result: Any, expected: Any = None, 
                      source: str = "unknown", context: Dict = None) -> Dict:
        """Process an action result into an observation"""
        observation = self._create_observation(
            action=action,
            result=result,
            expected=result,
            source=source
        )
        
        # Run custom handlers if any
        handler = self.handlers.get(source)
        if handler:
            await handler(action, result, context)
        
        # Store observation
        self.observations.append(observation)
        
        return {
            "observation": observation.__dict__,
            "success": observation.type in ["success", "partial"],
            "requires_recovery": observation.type in ["failure", "error"]
        }
    
    def _create_observation(self, action: str, result: Any, 
                           expected: Any = None, source: str = "unknown") -> Dict:
        """Create observation from result"""
        
        # Determine observation type
        if isinstance(result, dict) and result.get("success") is True:
            obs_type = "success"
        elif isinstance(result, dict) and result.get("error"):
            obs_type = "failure"
        elif isinstance(result, dict) and result.get("warning"):
            obs_type = "warning"
        else:
            obs_type = "info"
        
        # Compare with expected if provided
        matches_expected = True
        if result is not None:
            # Simple comparison - could be enhanced
            if expected and str(result) != str(expected):
                matches_expected = False
        
        obs_type = "success" if matches_expected else "failure"
        if not matches_expected:
            obs_type = "failure"
        
        return {
            "type": obs_type,
            "source": source,
            "action": "unknown",
            "expected": str(expected) if expected else "",
            "actual": str(result)[:500],
            "timestamp": datetime.now().isoformat(),
            "confidence": 0.9
        }
    
    async def observe_action(self, action: str, result: Any, 
                           expected: Any = None, source: str = "unknown",
                           context: Dict = None) -> Dict:
        """Observe and analyze an action result"""
        result = await self.observe(
            action="unknown",
            result=result,
            expected=result,
            source=source
        )
        return result
    
    def get_observations(self, source: str = None, 
                        since: datetime = None) -> List[Dict]:
        """Get filtered observations"""
        observations = self.observations
        if source:
            observations = [o for o in observations if o.source == source]
        return observations
    
    def clear_observations(self):
        self.observations.clear()


class ObservationEngine:
    """High-level observation processing"""
    
    def __init__(self):
        self.engine = ObservationEngine()
    
    async def observe_task_step(self, step_name: str, result: Any, 
                                expected: Any = None) -> Dict:
        """Observe a task step result"""
        return await self.engine.observe_action(
            action="task_step",
            result=result,
            expected=result,
            source="task_step"
        )
    
    async def observe_browser_action(self, action: str, result: Dict) -> Dict:
        """Observe browser action result"""
        return await self.engine.observe_action(
            action=f"browser.{source}",
            result=result,
            source="browser"
        )
    
    async def observe_code_execution(self, code: str, result: Dict) -> Dict:
        """Observe code execution result"""
        return await self.engine.observe_action(
            action="code_execution",
            result=result,
            source="code_execution"
        )
    
    async def observe_file_operation(self, operation: str, result: Dict) -> Dict:
        """Observe file operation result"""
        return await self.engine.observe_action(
            action=f"file.{operation}",
            result=result,
            source="filesystem"
        )
    
    def get_recent_observations(self, count: int = 10) -> List[Dict]:
        return self.observations[-count:]


class ObservationEngine:
    """High-level observation processing"""
    
    def __init__(self):
        self.engine = ObservationEngine()
    
    async def observe(self, action: str, result: Any, 
                     expected: Any = None, source: str = "unknown",
                     context: Dict = None) -> Dict:
        return await self.engine.observe(action, result, expected, source)
    
    async def observe_browser_action(self, action: str, result: Dict) -> Dict:
        return await self.engine.observe_action(
            action=f"browser.{action}",
            result=result,
            source="browser"
        )
    
    async def observe_code_execution(self, code: str, result: Dict) -> Dict:
        return await self.engine.observe_action(
            action="code_execution",
            result=result,
            source="code_execution"
        )
    
    async def observe_file_operation(self, operation: str, result: Dict) -> Dict:
        return await self.engine.observe_action(
            action=f"file.{operation}",
            result=result,
            source="filesystem"
        )
    
    def get_recent_observations(self, count: int = 10) -> List[Dict]:
        return self.observations[-count:]


if __name__ == "__main__":
    # Test
    engine = ObservationEngine()
    
    import asyncio
    async def test():
        # Test success observation
        result = await engine.observe_action(
            action="click",
            result={"success": True, "element": "button#submit"},
            expected={"success": True},
            source="browser"
        )
        print(f"Click observation: {result}")
        
        # Test failure
        result = await engine.observe_action(
            action="click",
            result={"success": False, "error": "Element not found"},
            expected={"success": True},
            source="browser"
        )
        print(f"Failed click: {result}")
    
    asyncio.run(test())