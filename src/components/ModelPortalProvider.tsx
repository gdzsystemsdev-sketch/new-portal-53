import { createContext, useContext, type ReactNode } from 'react';

interface ModelPortalContextValue {
  creatorId: string | null;
  onOpenMeetings: () => void;
}

const ModelPortalContext = createContext<ModelPortalContextValue>({
  creatorId: null,
  onOpenMeetings: () => {},
});

export function ModelPortalProvider({
  creatorId,
  onOpenMeetings,
  children,
}: ModelPortalContextValue & { children: ReactNode }) {
  return (
    <ModelPortalContext.Provider value={{ creatorId, onOpenMeetings }}>
      {children}
    </ModelPortalContext.Provider>
  );
}

export function useModelPortal(): ModelPortalContextValue {
  return useContext(ModelPortalContext);
}
