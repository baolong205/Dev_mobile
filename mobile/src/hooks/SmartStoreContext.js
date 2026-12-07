import React, { createContext, useContext } from 'react';
import { useSmartStoreSocket } from './useSmartStoreSocket';
import { useAlerts } from './useAlerts';
import { useNotifications } from './useNotifications';
import { useInventory } from './useInventory';
const Context = createContext(null);
export function SmartStoreProvider({ children }) {
  const state = useSmartStoreSocket();
  const alerts = useAlerts();
  const notifications = useNotifications();
  const inventory = useInventory();
  return <Context.Provider value={{ ...state, alerts, notifications, inventory }}>{children}</Context.Provider>;
}
export const useSmartStore = () => useContext(Context);
