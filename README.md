# Chrome Extension Boilerplate

A modern Chrome extension boilerplate built with **React 19**, **TypeScript**, **Vite**, and **Tailwind CSS**. This template provides a complete development environment with hot module reloading, a monorepo structure, and support for both Chrome and Firefox browsers.

## ✨ Features

- ⚡️ **Vite** - Lightning-fast builds and HMR (Hot Module Reload)
- ⚛️ **React 19** - Latest React with full TypeScript support
- 🎨 **Tailwind CSS** - Utility-first CSS framework
- 📦 **Turborepo** - High-performance monorepo build system
- 🌍 **i18n** - Built-in internationalization (English & Korean)
- 🦊 **Firefox Support** - Cross-browser compatible
- 🔧 **TypeScript** - Full type safety across the entire project

## 🏗️ Architecture

This boilerplate includes all common Chrome extension components:

- **Popup** - Extension icon popup interface
- **Options Page** - Extension settings page
- **Side Panel** - Chrome's side panel API integration
- **New Tab Override** - Custom new tab page
- **Content Scripts** - Scripts injected into web pages
- **Background Service Worker** - Background task handler
- **DevTools** - Custom DevTools panel

## 📁 Project Structure

chessDex/
├── chrome-extension/ # Extension manifest configuration
├── pages/ # Extension UI pages
│ ├── popup/ # Popup interface
│ ├── options/ # Options/settings page
│ ├── side-panel/ # Side panel interface
│ ├── new-tab/ # New tab page
│ ├── devtools/ # DevTools integration
│ ├── devtools-panel/ # DevTools panel UI
│ ├── content/ # Content scripts
│ ├── content-ui/ # Content script UI components
│ └── content-runtime/ # Content script runtime logic
├── packages/ # Shared packages (monorepo)
│ ├── dev-utils/ # Development utilities
│ ├── env/ # Environment management
│ ├── hmr/ # Hot module reloading
│ ├── i18n/ # Internationalization
│ ├── module-manager/ # Module management tools
│ ├── shared/ # Shared utilities and types
│ ├── storage/ # Chrome storage API wrapper
│ ├── ui/ # Shared UI components
│ ├── vite-config/ # Shared Vite configuration
│ └── zipper/ # Extension packaging
└── dist/ # Built extension output
