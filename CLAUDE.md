# Task: Functional State Management and UI Repair

## 1. Structural Fix: Navigation Layout & "Bleeding"
* **Correction:** Fix the text overflow issue visible in the current UI.
* **Layout Requirements:** * Set a strict container height with flex-centering to ensure vertical alignment.
    * Use dynamic width or padding-based sizing to ensure the "EERIE" logo and links do not bleed out of the background pill.
    * Apply `whitespace-nowrap` to prevent line-breaking within the navbar.

## 2. Functional Navigation & State Management
* **Route Logic:** Implement a global state to handle view switching within the single-page application.
* **Navigation Actions:**
    * **EERIE (Logo):** Must function as a "Home" link, resetting the view to the 3D forest.
    * **Home Link:** Navigates the user to the base interactive forest state.
    * **About Link:** Triggers a dedicated "About" content overlay.

## 3. "About" View Content
* **Interface:** Create a full-screen modal or overlay using glassmorphism effects (high blur, low opacity background).
* **Content:** * **Headline:** "The Hidden Grove" or similar high-end terminology.
    * **Body Text:** Provide a brief description of the application (e.g., "An interactive experiment exploring the hidden layers of nature through real-time GLSL shaders and fluid dynamics").
* **Transition:** Use smooth fade-in/fade-out animations for the overlay.

## 4. UI Visibility & Interaction
* **Hover Logic:** Ensure the navbar remains hidden during deep interaction with the forest, only appearing when the user scrolls to the top or hovers over a top-screen trigger zone.
* **Z-Index Management:** Maintain a strict hierarchy where the navbar remains accessible and clickable even when the "About" content is active.

## 5. Interaction Passthrough
* Ensure that when the navbar or "About" overlay is active, mouse events are handled correctly so they do not unintentionally trigger the "Liquid Reveal" effect in the background.