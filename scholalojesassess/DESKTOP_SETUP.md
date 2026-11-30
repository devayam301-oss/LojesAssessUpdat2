# Running & Packaging DevAMathLab as a Portable Desktop App

Everything in this app runs **100% offline** (built-in problems, canvas diagrams, bundled Kalam fonts, voiceover via OS voices, 2nd-screen Stage sync, and 1080p/2K/4K `.webm` video recording).

---

## Step 1: Download the Project from AI Studio
1. Click the **Download** icon in the AI Studio top toolbar to download the project `.zip`.
2. Extract (unzip) the folder onto your computer (for example: `C:\DevAMathLab`).

---

## Step 2: Install Node.js & Build the Desktop App (One-Time Setup)
*(Requires [Node.js LTS](https://nodejs.org/) installed on the build computer.)*

1. Open Command Prompt / PowerShell (Windows) or Terminal (Mac/Linux) inside the extracted folder.
2. Install project packages + Electron packager:
   ```bash
   npm install --legacy-peer-deps
   npm install -D electron electron-builder --legacy-peer-deps
   ```
3. **Test running as a Desktop Window immediately:**
   ```bash
   npm run electron:start
   ```
4. **Build the Standalone Desktop App & Portable `.exe`:**
   ```bash
   npm run electron:build
   ```
   Wait ~1–2 minutes. Your finished desktop app files will appear inside the **`release/`** folder:
   - **Windows Portable (Single File — Best for Google Drive):** `release\Schola Lojes Math Studio 1.0.0.exe` *(double-click and run on any Windows PC—no installation or Node.js required!)*
   - **Windows Installer:** `release\Schola Lojes Math Studio Setup 1.0.0.exe`
   - **macOS:** `release\*.dmg`
   - **Linux:** `release\*.AppImage`

---

## Step 3: Save to Google Drive & Run on Another System
1. Upload the **Portable `.exe`** (or `.dmg` / `.AppImage`) from the `release/` folder to your **Google Drive**.
2. On the **other computer**, download that single `.exe` file from Google Drive and double-click it to launch **DevAMathLab** completely offline.
   - *(Note: On Windows, the first time you run a self-built `.exe`, Windows SmartScreen may show "More info" → click **More info** → **Run anyway**.)*

### Alternative Zero-Build Option (Any Computer, No Node.js Required)
Inside the live app, you can also click **Export HTML** to save a single `.html` file to Google Drive. On any other PC (Windows/Mac/Chromebook), download and double-click that `.html` file to open it directly in Chrome/Edge offline.
