module.exports = {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: "from-indigo-500 to-violet-600",
        secondary: "from-blue-500 to-cyan-600",
        background: "bg-gray-900",
        card: "bg-gray-800",
        text: "text-white",
        muted: "text-text-gray-200",
        border: "border-gray-700"
      },
      fontFamily: {
        primary: ["'Inter', sans-serif"],
        secondary: ["'DM Sans', sans-serif"]
      }
    }
  },
  plugins: []
}