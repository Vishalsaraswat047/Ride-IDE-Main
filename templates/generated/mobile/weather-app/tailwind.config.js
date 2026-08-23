module.exports = {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: "from-indigo-500 to-violet-600",
        secondary: "from-blue-500 to-cyan-600",
        background: "bg-indigo-50",
        card: "bg-white",
        text: "text-text-gray-900",
        muted: "text-text-gray-600",
        border: "border-gray-200"
      },
      fontFamily: {
        primary: ["'Inter', sans-serif"],
        secondary: ["'DM Sans', sans-serif"]
      }
    }
  },
  plugins: []
}