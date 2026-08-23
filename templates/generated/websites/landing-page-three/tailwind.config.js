module.exports = {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: "from-indigo-500 to-violet-600",
        secondary: "from-blue-500 to-cyan-600",
        background: "bg-gradient-to-b from-indigo-50 via-purple-50 to-pink-100",
        card: "bg-white",
        text: "text-gray-900",
        muted: "text-gray-600",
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