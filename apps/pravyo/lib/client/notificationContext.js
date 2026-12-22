"use client";

import { createContext, useContext } from "react";

// The state contract is independent of the component that renders toast UI.
export const NotificationContext = createContext();

export function useNotification() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error("useNotification must be used within NotificationProvider");
  }
  return context;
}
