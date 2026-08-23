
import { FC } from "react";

export const Footer: FC = () => {
  return (
    <footer class="border-t border-text-gray-600 bg-bg-gray-50 py-12">
      <div class="max-w-7xl mx-auto px-6">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <h4 class="font-bold mb-4">RIDE</h4>
            <p class="text-text-gray-600 text-sm">The template generation platform.</p>
          </div>
          <div>
            <h4 class="font-bold mb-4">Product</h4>
            <ul class="space-y-2 text-text-gray-600 text-sm">
              <li><a href="#" class="hover:from-indigo-500 to-violet-600 transition-colors">Templates</a></li>
              <li><a href="#" class="hover:from-indigo-500 to-violet-600 transition-colors">Features</a></li>
              <li><a href="#" class="hover:from-indigo-500 to-violet-600 transition-colors">Pricing</a></li>
            </ul>
          </div>
          <div>
            <h4 class="font-bold mb-4">Company</h4>
            <ul class="space-y-2 text-text-gray-600 text-sm">
              <li><a href="#" class="hover:from-indigo-500 to-violet-600 transition-colors">About</a></li>
              <li><a href="#" class="hover:from-indigo-500 to-violet-600 transition-colors">Careers</a></li>
              <li><a href="#" class="hover:from-indigo-500 to-violet-600 transition-colors">Contact</a></li>
            </ul>
          </div>
          <div>
            <h4 class="font-bold mb-4">Resources</h4>
            <ul class="space-y-2 text-text-gray-600 text-sm">
              <li><a href="#" class="hover:from-indigo-500 to-violet-600 transition-colors">Docs</a></li>
              <li><a href="#" class="hover:from-indigo-500 to-violet-600 transition-colors">Community</a></li>
              <li><a href="#" class="hover:from-indigo-500 to-violet-600 transition-colors">Blog</a></li>
            </ul>
          </div>
        </div>
        <div class="mt-8 pt-8 border-t border-text-gray-600 flex flex-col sm:flex-row justify-between align-items-center">
          <p class="text-text-gray-600 text-sm copyright">2024 RIDE. All rights reserved.</p>
          <div class="flex items-center gap-4">
            <a href="#" class="text-text-gray-600 hover:from-indigo-500 to-violet-600 transition-colors" aria-label="GitHub">
              <svg class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 7.369 6.598 9.212.542.111.733-.264.8-.76.18-.69.464-1.61.534-2.346-.2.103-.332.423-.697.697-.18.246-.414.596-.582.804v.078l.405 2.15a20.16 20.16 0 00-1.98 1.665 20.55 20.55 0 00.657 2.831 20.36 20.36 0 001.826.246 20.48 20.48 0 001.399-.781 20.35 20.35 0 00-.694-1.816 20.27 20.27 0 00-1.1-.697 20.17 20.17 0 00-1.562-.375L8.314 13.07a20.56 20.56 0 00-.279-2.015 20.46 20.46 0 00-1.482-.8v-.088l-.443-2.35a20.6 20.6 0 00-2.29-1.105 20.94 20.94 0 00-2.057-.546 21.25 21.25 0 00-.648-.107 21.16 21.16 0 00-.528-.285 21.06 21.06 0 00-.276-.323zM12 2a10 10 0 110 20 10 10 0 010-20zM14.06 8.08l-3.42 5.43 5.54-2.13a.75.75 0 00-.187-.952l2.85-4.25a.75.75 0 00-.835-.609l-5.46 2.18a.75.75 0 00-.835-.609l-5.46 2.18zM7.35 10.73l2.28 3.88a.75.75 0 00.645.26l3.75-1.5a.75.75 0 00-.29-1.018l-3.84-3.35.985-3.38a.75.75 0 00-.713-.697l-3.35 3.84a.75.75 0 00.26 1.018l2.27 3.876z" /></svg>
            </a>
            <a href="#" class="text-text-gray-600 hover:from-indigo-500 to-violet-600 transition-colors" aria-label="Twitter">
              <svg class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor"><path d="M12 5.84l-6.17 2.06 1.88 7.17 5.63-1.85-.24 2.18c-.43.66-.9 1.16-1.45 1.54-.36.23-.72.36-1.09.39a8.11 8.11 0 01-.85-.25l-.17-1.43a7.99 7.99 0 00-.28-1.25c.06-.35.12-.7 .18-.106.16.93.38 1.85.5 2.92.12.12.23.25.35.39.15.15.25.31.35.48 0 .21-.05.39-.17.5-.12.11-.25.18-.4.22a11.83 11.83 0 01-.698.137 11.92 11.92 0 01-.946-.485 8.09 8.09 0 01-.711-.728 8.16 8.16 0 01-.317-1.077 8.16 8.16 0 01-.157-1.195 8.21 8.21 0 01.186-1.088 8.21 8.21 0 01.772-.538 8.3 8.3 0 011.172.245 8.31 8.31 0 011.097.657 8.23 8.23 0 01.562 1.088 8.18 8.18 0 01.207 1.566 8.01 8.01 0 01-.23 1.047z" /></svg>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};
