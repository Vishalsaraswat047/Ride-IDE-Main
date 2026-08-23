"""
RYZEN Goal Interpreter
=======================
Converts natural language goals into structured goal representations.
"""
from dataclasses import dataclass, field
from typing import List, Dict, Any, Optional
from enum import Enum
import re
import json


class GoalType(Enum):
    CODING = "coding"
    WEB = "web"
    RESEARCH = "research"
    FILE_OPERATION = "file_operation"
    APPLICATION_CONTROL = "application_control"
    COMMUNICATION = "communication"
    CREATIVE = "creative"
    SYSTEM = "system"
    UNKNOWN = "unknown"


class GoalPriority(Enum):
    LOW = 0
    NORMAL = 1
    HIGH = 2
    CRITICAL = 3


@dataclass
class Goal:
    """Structured goal representation"""
    original_text: str
    goal_type: GoalType
    intent: str
    entities: Dict[str, Any] = None
    constraints: List[str] = None
    required_tools: List[str] = None
    required_skills: List[str] = None
    priority: GoalPriority = GoalPriority.NORMAL
    requires_confirmation: bool = False
    expected_output: str = ""
    success_criteria: List[str] = None
    metadata: Dict[str, Any] = None
    
    def __post_init__(self):
        if self.entities is None:
            self.entities = {}
        if self.constraints is None:
            self.constraints = []
        if self.required_tools is None:
            self.required_tools = []
        if self.required_skills is None:
            self.required_skills = []
        if self.success_criteria is None:
            self.success_criteria = []
        if self.metadata is None:
            self.metadata = {}


@dataclass
class GoalInterpretation:
    """Result of goal interpretation"""
    goal: "Goal"
    confidence: float
    alternative_interpretations: List["Goal"] = None
    suggested_skills: List[str] = None
    estimated_complexity: int = 1  # 1-10 scale
    estimated_steps: int = 1
    requires_confirmation: bool = False
    
    def __post_init__(self):
        if self.alternative_interpretations is None:
            self.alternative_interpretations = []
        if self.suggested_skills is None:
            self.suggested_skills = []


class GoalInterpreter:
    """Interprets natural language goals into structured representations"""
    
    def __init__(self, model=None, tokenizer=None):
        self.model = model
        self.tokenizer = tokenizer
        
        # Patterns for goal type detection
        self.type_patterns = {
            GoalType.CODING: [
                r"\b(code|program|script|function|class|api|endpoint|bug|fix|debug|refactor)\b",
                r"\b(python|javascript|typescript|react|vue|node|django|flask)\b",
            ],
            GoalType.WEB: [
                r"\b(browse|website|url|link|page|site|web|html|css|dom)\b",
            ],
            GoalType.RESEARCH: [
                r"\b(research|search|find|look up|investigate|compare|analyze)\b",
            ],
            GoalType.FILE_OPERATION: [
                r"\b(file|folder|directory|create|delete|move|copy|rename|read|write)\b",
            ],
            GoalType.APPLICATION_CONTROL: [
                r"\b(open|close|launch|start|stop|switch|minimize|maximize)\b",
            ],
            GoalType.COMMUNICATION: [
                r"\b(email|message|send|notify|chat|message|slack|discord)\b",
            ],
            GoalType.CREATIVE: [
                r"\b(design|create|draw|generate|write|compose|draft)\b",
            ],
            GoalType.SYSTEM: [
                r"\b(system|process|service|daemon|memory|cpu|disk|network)\b",
            ],
        }
        
        # Tool requirements by goal type
        self.tool_requirements = {
            GoalType.CODING: ["coding", "terminal", "git", "ide"],
            GoalType.WEB: ["browser", "web_extraction", "search"],
            GoalType.RESEARCH: ["browser", "search", "research", "web_extraction"],
            GoalType.FILE_OPERATION: ["files", "terminal"],
            GoalType.APPLICATION_CONTROL: ["computer", "applications"],
            GoalType.COMMUNICATION: ["email", "messaging", "calendar"],
            GoalType.CREATIVE: ["design", "graphics", "editor"],
            GoalType.SYSTEM: ["terminal", "system", "monitor"],
        }
        
        # Skill requirements by goal type
        self.skill_requirements = {
            GoalType.CODING: ["coding", "terminal", "git", "debugging"],
            GoalType.WEB: ["browser", "web_extraction", "research"],
            GoalType.RESEARCH: ["browser", "search", "research", "analysis"],
            GoalType.FILE_OPERATION: ["files", "terminal"],
            GoalType.APPLICATION_CONTROL: ["computer", "applications"],
            GoalType.COMMUNICATION: ["email", "messaging", "calendar"],
            GoalType.CREATIVE: ["design", "graphics", "editor"],
            GoalType.SYSTEM: ["terminal", "system", "monitor"],
        }
    
    def interpret(self, text: str, context: Dict = None) -> "GoalInterpretation":
        """Interpret natural language goal into structured representation"""
        text_lower = text.lower().strip()
        
        # Detect goal type
        goal_type = self._detect_goal_type(text_lower)
        
        # Extract intent
        intent = self._extract_intent(text)
        
        # Extract entities
        entities = self._extract_entities(text)
        
        # Determine required tools/skills
        required_tools = self._get_required_tools(goal_type)
        required_skills = self._get_required_skills(goal_type)
        
        # Determine constraints
        constraints = self._extract_constraints(text)
        
        # Estimate complexity
        complexity = self._estimate_complexity(text, goal_type)
        
        # Determine if confirmation needed
        requires_confirmation = self._needs_confirmation(text, goal_type)
        
        # Build goal
        goal = Goal(
            original_text=text,
            goal_type=goal_type,
            intent=intent,
            entities=entities,
            constraints=self._extract_constraints(text),
            required_tools=self._get_required_tools(goal_type),
            required_skills=required_skills,
            priority=self._determine_priority(text),
            requires_confirmation=self._needs_confirmation(text, goal_type),
            expected_output=self._estimate_output(text),
            success_criteria=self._extract_success_criteria(text),
            metadata={"original_text": text}
        )
        
        # Generate interpretation
        interpretation = GoalInterpretation(
            goal=goal,
            confidence=self._calculate_confidence(text, goal_type),
            suggested_skills=self._get_required_skills(goal_type),
            estimated_complexity=self._estimate_complexity(text, goal_type),
            estimated_steps=self._estimate_steps(text, goal_type),
            requires_confirmation=self._needs_confirmation(text, goal_type)
        )
        
        return interpretation
    
    def _detect_goal_type(self, text: str) -> GoalType:
        scores = {gt: 0 for gt in GoalType}
        for gt, patterns in self.type_patterns.items():
            for pattern in patterns:
                matches = len(re.findall(pattern, text))
                scores[gt] += matches
        
        max_score = max(scores.values())
        if max_score == 0:
            return GoalType.UNKNOWN
        return max(scores, key=scores.get)
    
    def _extract_intent(self, text: str) -> str:
        # Simple heuristic - first sentence or first clause
        sentences = re.split(r'[.!?]', text)
        if sentences:
            return sentences[0].strip()
        return text[:100].strip()
    
    def _extract_entities(self, text: str) -> Dict:
        entities = {}
        
        # URLs
        urls = re.findall(r'https?://[^\s]+', text)
        if urls:
            entities["urls"] = urls
        
        # File paths
        paths = re.findall(r'[~/\\][\w/\\.-]+', text)
        if paths:
            entities["paths"] = paths
        
        # Numbers
        numbers = re.findall(r'\b\d+\b', text)
        if numbers:
            entities["numbers"] = [int(n) for n in numbers]
        
        # Quoted strings
        quoted = re.findall(r'["\']([^"\']+)["\']', text)
        if quoted:
            entities["quoted"] = quoted
        
        return entities
    
    def _extract_constraints(self, text: str) -> List[str]:
        constraints = []
        constraint_patterns = [
            r'\b(without|without using|don\'t use|avoid|must not|should not)\s+(\w+)',
            r'\b(only|only use|must use|require)\s+(\w+)',
            r'\b(with|using|in)\s+(\w+)',
        ]
        for pattern in constraint_patterns:
            matches = re.findall(pattern, text, re.IGNORECASE)
            constraints.extend([f"{m[0]} {m[1]}" for m in matches])
        return constraints
    
    def _get_required_tools(self, goal_type: GoalType) -> List[str]:
        return self.tool_requirements.get(goal_type, ["general"])
    
    def _get_required_skills(self, goal_type: GoalType) -> List[str]:
        return self.skill_requirements.get(goal_type, ["general"])
    
    def _estimate_complexity(self, text: str, goal_type: GoalType) -> int:
        base_complexity = {
            GoalType.CODING: 6,
            GoalType.WEB: 4,
            GoalType.RESEARCH: 5,
            GoalType.FILE_OPERATION: 2,
            GoalType.APPLICATION_CONTROL: 3,
            GoalType.COMMUNICATION: 3,
            GoalType.CREATIVE: 5,
            GoalType.SYSTEM: 4,
            GoalType.UNKNOWN: 3,
        }
        base = base_complexity.get(goal_type, 3)
        
        # Adjust based on text length and complexity indicators
        word_count = len(text.split())
        if word_count > 50:
            complexity = min(10, base + 2)
        elif word_count > 20:
            complexity = base + 1
        else:
            complexity = base
        
        # Additional complexity indicators
        complexity_indicators = [
            "multiple", "several", "many", "all", "each", "every",
            "complex", "advanced", "custom", "integration",
            "authentication", "database", "api", "deployment"
        ]
        for indicator in complexity_indicators:
            if indicator in text.lower():
                complexity = min(10, complexity + 1)
        
        return complexity
    
    def _estimate_steps(self, text: str, goal_type: GoalType) -> int:
        base_steps = {
            GoalType.CODING: 8,
            GoalType.WEB: 5,
            GoalType.RESEARCH: 6,
            GoalType.FILE_OPERATION: 3,
            GoalType.APPLICATION_CONTROL: 4,
            GoalType.COMMUNICATION: 4,
            GoalType.CREATIVE: 6,
            GoalType.SYSTEM: 4,
            GoalType.UNKNOWN: 3,
        }
        return self._estimate_complexity("", goal_type) * 2
    
    def _needs_confirmation(self, text: str, goal_type: GoalType) -> bool:
        confirmation_triggers = [
            "delete", "remove", "delete", "remove",
            "send", "send email", "send message",
            "publish", "deploy", "deploy to",
            "delete", "drop", "truncate",
            "purchase", "buy", "purchase",
            "delete account", "delete user",
        ]
        text_lower = text.lower()
        for trigger in confirmation_triggers:
            if trigger in text_lower:
                return True
        return False
    
    def _estimate_output(self, text: str) -> str:
        outputs = {
            GoalType.CODING: "code files",
            GoalType.WEB: "web pages or data",
            GoalType.RESEARCH: "research report",
            GoalType.FILE_OPERATION: "file operations",
            GoalType.APPLICATION_CONTROL: "application state change",
            GoalType.COMMUNICATION: "message sent",
            GoalType.CREATIVE: "creative output",
            GoalType.SYSTEM: "system change",
            GoalType.UNKNOWN: "result",
        }
        return f"Expected output: {outputs.get(GoalType.UNKNOWN, 'result')}"
    
    def _extract_success_criteria(self, text: str) -> List[str]:
        criteria = []
        # Look for explicit success criteria
        patterns = [
            r'(success|done|complete|finished|working)\s+(when|if|after)\s+([^.]+)',
            r'(verify|verify that|check that|ensure|ensure that)\s+([^.]+)',
        ]
        for pattern in patterns:
            matches = re.findall(pattern, text, re.IGNORECASE)
            for match in matches:
                criteria.append(match if isinstance(match, str) else match[-1])
        return criteria
    
    def _calculate_confidence(self, text: str, goal_type: GoalType) -> float:
        score = self._detect_goal_type(text.lower()).value
        # This is simplified - in reality would use model confidence
        return 0.85  # Default high confidence
    
    def interpret_batch(self, texts: List[str]) -> List:
        """Interpret multiple goals"""
        return [self.interpret(text) for text in texts]


if __name__ == "__main__":
    # Test
    interpreter = GoalInterpreter()
    
    test_goals = [
        "Build a SaaS landing page with pricing",
        "Find the best React tutorial on YouTube",
        "Send an email to john@example.com",
        "Open VS Code and create a new React component",
    ]
    
    for goal_text in test_goals:
        result = interpreter.interpret(goal_text)
        print(f"\nInput: {goal_text}")
        print(f"  Type: {result.goal.goal_type.value}")
        print(f"  Intent: {result.goal.intent}")
        print(f"  Complexity: {result.estimated_complexity}/10")
        print(f"  Steps: {result.estimated_steps}")
        print(f"  Skills: {result.suggested_skills}")
        print(f"  Confirmation needed: {result.requires_confirmation}")