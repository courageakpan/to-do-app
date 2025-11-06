# Todo App

A React Native Todo app built with Expo, TypeScript, and Convex for real-time data synchronization.

## Features

- Light/Dark theme with persistence
- Real-time CRUD operations with Convex
- Drag-to-reorder functionality
- Search and filter todos
- Create, edit, and delete todos
- Due date support
- Responsive design

## Setup

1. Install dependencies:
```bash
npm install
```

2. Configure Convex:
   - Create a Convex project at https://convex.dev
   - Replace `CONVEX_URL_PLACEHOLDER` in app.json with your Convex project URL
   - Set up the required Convex functions (createTodo, updateTodo, deleteTodo, reorderTodos, todos)

3. Run the app:
```bash
# For iOS
npm run ios

# For Android
npm run android

# For Web
npm run web

# Or start the Expo development server
npm start
```

## Project Structure

- `App.tsx` - Main application component with all UI and logic
- `package.json` - Project dependencies and scripts
- `tsconfig.json` - TypeScript configuration
- `app.json` - Expo configuration
- `expo-env.d.ts` - TypeScript environment declarations

## Dependencies

- React Native with Expo
- Styled Components for styling
- Convex for real-time data synchronization
- React Native Draggable FlatList for drag-to-reorder
- Expo Linear Gradient for gradient backgrounds
- AsyncStorage for theme persistence

## Notes

- This is a single-file implementation for simplicity
- Convex backend functions need to be implemented separately
- The app will work locally but requires a Convex deployment for real-time synchronization