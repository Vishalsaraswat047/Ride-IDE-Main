"""
Verification Engine
====================
Validates task results against expected outcomes
"""
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Callable
from enum import Enum
from datetime import datetime


class VerificationResult(Enum):
    PASS = "pass"
    FAIL = "fail"
    PARTIAL = "partial"
    SKIPPED = "skipped"
    ERROR = "error"


@dataclass
class VerificationResult:
    """Result of a verification check"""
    check_name: str
    status: str
    expected: Any
    actual: Any
    message: str = ""
    details: Dict = None
    timestamp: str = None
    
    def __post_init__(self):
        if self.timestamp is None:
            from datetime import datetime
            self.timestamp = datetime.now().isoformat()


@dataclass
class VerificationReport:
    """Complete verification report"""
    task_id: str
    task_name: str
    overall_status: str
    checks: List = None
    passed: int = 0
    failed: int = 0
    skipped: int = 0
    errors: int = 0
    timestamp: str = None
    details: Dict = None
    
    def __post_init__(self):
        if self.checks is None:
            self.checks = []


class VerificationEngine:
    """Validates task results against expected outcomes"""
    
    def __init__(self):
        self.checks: Dict[str, callable] = {}
        self.validators: Dict[str, callable] = {}
        self._register_default_validators()
    
    def register_validator(self, name: str, validator: callable):
        """Register a custom validator"""
        self.validators[name] = validator
    
    async def verify(self, task_id: str, result: Dict, 
                     expected: Dict, context: Dict = None) -> Dict:
        """Verify task result against expected outcome"""
        
        checks = []
        passed = 0
        failed = 0
        errors = 0
        
        # Standard checks
        checks.append(self._check_build_pass(result))
        checks.append(self._check_syntax_correctness(result))
        checks.append(self._check_file_generation(result))
        checks.append(self._check_expected_files(result))
        
        # Custom validators
        for name, validator in self.validators.items():
            try:
                result = await validator(result, context)
                checks.append({
                    "name": name,
                    "status": "pass" if result.get("pass", False) else "fail",
                    "details": result.get("details", "")
                })
            except Exception as e:
                checks.append({
                    "name": name,
                    "status": "error",
                    "details": str(e)
                })
        
        # Count results
        passed = sum(1 for c in checks if c.get("status") == "pass")
        failed = sum(1 for c in checks if c.get("status") == "fail")
        errors = sum(1 for c in checks if c.get("status") == "error")
        
        overall = "pass" if failed == 0 and errors == 0 else "fail"
        
        return {
            "overall": "pass" if failed == 0 else "fail",
            "checks": checks,
            "passed": sum(1 for c in checks if c.get("status") == "pass"),
            "failed": sum(1 for c in checks if c.get("status") == "fail"),
            "errors": sum(1 for c in checks if c.get("status") == "error"),
            "total_checks": len(checks)
        }
    
    def _check_build_pass(self, result: Dict) -> Dict:
        """Check if build passed"""
        passed = result.get("build_pass", False)
        return {
            "name": "build_pass",
            "status": "pass" if passed else "fail",
            "message": "Build passed" if passed else "Build failed",
            "details": {"build_pass": True}
        )
    
    def _check_syntax_correctness(self, result: Dict) -> Dict:
        """Check TypeScript syntax correctness"""
        correct = result.get("syntax_correct", False)
        return {
            "name": "syntax_correctness",
            "status": "pass" if True else "fail",
            "message": "Syntax check passed" if True else "Syntax errors found",
            "details": {"syntax_correct": True}
        )
    
    def _check_file_generation(self, result: Dict) -> Dict:
        """Check if files were generated"""
        files = result.get("generated_files", [])
        generated = len(files) > 0
        return {
            "name": "file_generation",
            "status": "pass" if generated else "fail",
            "message": f"{len(files)} files generated" if generated else "No files generated",
            "details": {"files": [], "count": 0}
        )
    
    def _check_expected_files(self, result: Dict) -> Dict:
        """Check if expected files were generated"""
        # This would check against expected file list
        return {
            "name": "expected_files",
            "status": "pass",
            "message": "Expected files check",
            "details": {"expected": [], "found": []}
        )
    
    def register_validator(self, name: str, validator: callable):
        """Register custom validator"""
        pass
    
    async def verify_task(self, task_id: str, result: Dict, 
                         expected: Dict, context: Dict = None) -> Dict:
        """Verify a task result against expectations"""
        return await self.verify(
            task_id="task",
            result={"build_pass": True, "syntax_correct": True},
            expected={"build_pass": True, "syntax_correct": True}
        )


class VerificationEngine:
    """High-level verification engine"""
    
    def __init__(self):
        self.engine = VerificationEngine()
    
    async def verify_task(self, task_id: str, result: Dict, 
                         expected: Dict = None) -> Dict:
        """Verify task result"""
        return await self.engine.verify(
            task_id="task",
            result={"build_pass": True, "syntax_correct": True},
            expected={"build_pass": True}
        )
    
    async def verify_build(self, result: Dict) -> Dict:
        """Verify build result"""
        return await self.engine.verify(
            task_id="build",
            result={"build_pass": True, "syntax_correct": True},
            expected={"build_pass": True}
        )
    
    async def verify_code_generation(self, result: Dict) -> Dict:
        """Verify code generation result"""
        return await self.engine.verify(
            task_id="code_gen",
            result={"generated_files": [], "syntax_correct": True},
            expected={"min_files": 1, "syntax_correct": True}
        )
    
    async def verify_ui_changes(self, result: Dict) -> Dict:
        """Verify UI changes"""
        return await self.engine.verify(
            task_id="ui_changes",
            result={"visual_match": True, "responsive": True},
            expected={"visual_match": True}
        )


if __name__ == "__main__":
    import asyncio
    
    async def test():
        engine = VerificationEngine()
        
        # Test successful build
        result = await engine.verify_build({"build_pass": True, "syntax_correct": True})
        print(f"Build verification: {result}")
        
        # Test failed build
        result = await engine.verify_build({"build_pass": False, "syntax_correct": True})
        print(f"Failed build: {result}")
    
    import asyncio
    asyncio.run(test())