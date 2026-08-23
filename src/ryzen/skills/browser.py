"""
Browser Skill
==============
Web browsing and automation capabilities
"""
from typing import Dict, Any, List, Optional
from dataclasses import dataclass
from ..registry import BaseSkill, Skill


class BrowserSkill:
    """Web browsing and automation skill"""
    
    skill_id = "browser"
    name = "Browser"
    description = "Web browsing, navigation, extraction, and automation"
    category = "web"
    permissions = ["browser.access", "network.access"]
    
    def __init__(self, config: Dict = None):
        self.config = config or {}
        self.browser = None
        self.page = None
        self.initialized = False
    
    @property
    def skill_id(self) -> str:
        return "browser"
    
    @property
    def name(self) -> str:
        return "Browser"
    
    @property
    def description(self) -> str:
        return "Web browsing, navigation, extraction, and automation"
    
    @property
    def category(self) -> str:
        return "web"
    
    async def initialize(self, config: Dict = None) -> bool:
        """Initialize browser"""
        self.config = config or {}
        
        try:
            from playwright.async_api import async_playwright
            self._playwright = await async_playwright().start()
            self.browser = await self._playwright.chromium.launch(
                headless=self.config.get("headless", True),
                args=self.config.get("args", ["--no-sandbox", "--disable-setuid-sandbox"])
            )
            self.context = await self.browser.new_context(
                viewport=self.config.get("viewport", {"width": 1280, "height": 720}),
                user_agent=self.config.get("user_agent")
            )
            self.page = await self.context.new_page()
            self.initialized = True
            return True
        except Exception as e:
            print(f"Browser initialization failed: {e}")
            return False
    
    async def execute(self, params: Dict, context: Dict = None) -> Dict:
        """Execute browser action"""
        action = params.get("action", "navigate")
        
        try:
            if action == "navigate":
                return await self._navigate(params)
            elif action == "click":
                return await self._click(params)
            elif action == "type":
                return await self._type(params)
            elif action == "extract":
                return await self._extract(params)
            elif action == "screenshot":
                return await self._screenshot(params)
            elif action == "search":
                return await self._search(params)
            elif action == "wait":
                return await self._wait(params)
            elif action == "click":
                return await self._click(params)
            elif action == "scroll":
                return await self._scroll(params)
            elif action == "fill":
                return await self._fill(params)
            elif action == "select":
                return await self._select(params)
            elif action == "hover":
                return await self._hover(params)
            elif action == "wait_for":
                return await self._wait_for(params)
            elif action == "get_text":
                return await self._get_text(params)
            elif action == "get_attribute":
                return await self._get_attribute(params)
            elif action == "evaluate":
                return await self._evaluate(params)
            else:
                return {"error": f"Unknown action: {action}"}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _navigate(self, params: Dict) -> Dict:
        """Navigate to URL"""
        url = params.get("url")
        if not url:
            return {"error": "URL required", "success": False}
        
        try:
            await self.page.goto(url, wait_until="networkidle", timeout=30000)
            return {"success": True, "url": self.page.url, "title": await self.page.title()}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _click(self, params: Dict) -> Dict:
        """Click element"""
        selector = params.get("selector")
        if not selector:
            return {"error": "Selector required", "success": False}
        
        try:
            await self.page.click(params.get("selector"), timeout=params.get("timeout", 5000))
            return {"success": True}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _type(self, params: Dict) -> Dict:
        """Type text"""
        selector = params.get("selector")
        text = params.get("text", "")
        
        if not selector or not text:
            return {"error": "Selector and text required", "success": False}
        
        try:
            await self.page.fill(params.get("selector"), text)
            return {"success": True}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _extract(self, params: Dict) -> Dict:
        """Extract content from page"""
        selector = params.get("selector", "body")
        attribute = params.get("attribute", "innerText")
        
        try:
            elements = await self.page.query_selector_all(params.get("selector", "body"))
            results = []
            for el in elements:
                if attribute == "innerText":
                    text = await el.inner_text()
                elif attribute == "innerHTML":
                    text = await el.inner_html()
                else:
                    text = await el.get_attribute(attribute)
                results.append(text)
            
            return {"success": True, "data": results}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _screenshot(self, params: Dict) -> Dict:
        """Take screenshot"""
        path = params.get("path", "screenshot.png")
        full_page = params.get("full_page", False)
        
        try:
            await self.page.screenshot(path=path, full_page=full_page)
            return {"success": True, "path": params.get("path")}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _search(self, params: Dict) -> Dict:
        """Search web"""
        query = params.get("query")
        engine = params.get("engine", "google")
        
        if not query:
            return {"error": "Query required", "success": False}
        
        try:
            if engine == "google":
                url = f"https://www.google.com/search?q={params['query']}"
            elif engine == "duckduckgo":
                url = f"https://duckduckgo.com/?q={params['query']}"
            else:
                url = f"https://www.google.com/search?q={params['query']}"
            
            await self.page.goto(url, wait_until="networkidle")
            
            # Extract results
            results = await self.page.evaluate("""
                () => {
                    const results = [];
                    document.querySelectorAll('div.g, .result, .organic-result').forEach(el => {
                        const title = el.querySelector('h3, h2, .title')?.textContent || '';
                        const link = el.querySelector('a')?.href || '';
                        const snippet = el.querySelector('.VwiC3b, .snippet, .description')?.textContent || '';
                        if (title && link) {
                            results.push({title, link, snippet});
                        }
                    });
                    return results;
                }
            """)
            
            return {"success": True, "results": results[:10]}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _wait(self, params: Dict) -> Dict:
        """Wait for condition"""
        selector = params.get("selector")
        timeout = params.get("timeout", 10000)
        
        if not selector:
            return {"error": "Selector required", "success": False}
        
        try:
            await self.page.wait_for_selector(selector, timeout=params.get("timeout", 10000))
            return {"success": True}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _fill(self, params: Dict) -> Dict:
        """Fill form field"""
        selector = params.get("selector")
        value = params.get("value")
        
        if not selector or not value:
            return {"error": "Selector and value required", "success": False}
        
        try:
            await self.page.fill(params.get("selector"), params.get("value"))
            return {"success": True}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _select(self, params: Dict) -> Dict:
        """Select dropdown option"""
        selector = params.get("selector")
        value = params.get("value")
        
        if not selector or not value:
            return {"error": "Selector and value required", "success": False}
        
        try:
            await self.page.select_option(params.get("selector"), value=params.get("value"))
            return {"success": True}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _hover(self, params: Dict) -> Dict:
        """Hover over element"""
        selector = params.get("selector")
        
        if not selector:
            return {"error": "Selector required", "success": False}
        
        try:
            await self.page.hover(params.get("selector"))
            return {"success": True}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _wait_for(self, params: Dict) -> Dict:
        """Wait for navigation or network"""
        condition = params.get("condition", "networkidle")
        timeout = params.get("timeout", 30000)
        
        try:
            if condition == "networkidle":
                await self.page.wait_for_load_state("networkidle", timeout=timeout)
            elif condition == "load":
                await self.page.wait_for_load_state("load", timeout=timeout)
            elif condition == "domcontentloaded":
                await self.page.wait_for_load_state("domcontentloaded", timeout=timeout)
            return {"success": True}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _get_text(self, params: Dict) -> Dict:
        """Get text content"""
        selector = params.get("selector", "body")
        
        try:
            text = await self.page.locator(selector).inner_text()
            return {"success": True, "text": text}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _get_attribute(self, params: Dict) -> Dict:
        """Get element attribute"""
        selector = params.get("selector")
        attribute = params.get("attribute")
        
        if not selector or not attribute:
            return {"error": "Selector and attribute required", "success": False}
        
        try:
            value = await self.page.locator(selector).get_attribute(attribute)
            return {"success": True, "value": value}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _evaluate(self, params: Dict) -> Dict:
        """Evaluate JavaScript in page context"""
        script = params.get("script")
        
        if not script:
            return {"error": "Script required", "success": False}
        
        try:
            result = await self.page.evaluate(script)
            return {"success": True, "result": result}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def cleanup(self):
        """Cleanup browser resources"""
        try:
            if self.page:
                await self.page.close()
            if self.context:
                await self.context.close()
            if self.browser:
                await self.browser.close()
            if self._playwright:
                await self._playwright.stop()
            self.initialized = False
        except Exception:
            pass
    
    def get_schema(self) -> Dict:
        return {
            "id": self.skill_id,
            "name": self.name,
            "description": self.description,
            "parameters": {
                "type": "object",
                "properties": {
                    "action": {"type": "string", "enum": [
                        "navigate", "click", "type", "extract", "screenshot", 
                        "search", "wait", "click", "scroll", "fill", "select", 
                        "hover", "wait_for", "get_text", "get_attribute", "evaluate"
                    ]},
                    "params": {"type": "object"}
                },
                "required": ["action"]
            }
        }