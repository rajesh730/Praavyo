jest.mock("react", () => ({
  ...jest.requireActual("react"),
  useContext: jest.fn(),
}));

import { useContext } from "react";
import { NotificationContext, useNotification } from "@/lib/client/notificationContext";
import {
  NotificationContext as componentContext,
  useNotification as componentHook,
} from "@/components/notifications/NotificationSystem";

describe("shared notification context", () => {
  it("keeps existing component imports attached to the same provider contract", () => {
    expect(componentContext).toBe(NotificationContext);
    expect(componentHook).toBe(useNotification);
  });

  it("returns the active provider value", () => {
    const value = { info: jest.fn(), success: jest.fn() };
    useContext.mockReturnValue(value);
    expect(useNotification()).toBe(value);
    expect(useContext).toHaveBeenCalledWith(NotificationContext);
  });

  it("reports a missing provider", () => {
    useContext.mockReturnValue(undefined);
    expect(() => useNotification()).toThrow("useNotification must be used within NotificationProvider");
  });
});
