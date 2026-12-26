import { useCallback, useEffect, useState } from 'react';
import {
  deleteUserFont,
  getPsdFontOverrides,
  getUserFonts,
  hydrateUserFonts,
  importUserFontFile,
  subscribeUserFonts,
  type UserFontRecord,
} from '../lib/userFontLibrary';
import type { StudioFontFamily, StudioUserFontFamily } from '../types/studio';

export function useUserFonts() {
  const [userFonts, setUserFonts] = useState<UserFontRecord[]>(() => getUserFonts());
  const [overrides, setOverrides] = useState<Record<string, StudioFontFamily>>(() =>
    getPsdFontOverrides()
  );

  useEffect(() => {
    void hydrateUserFonts();
    return subscribeUserFonts(() => {
      setUserFonts([...getUserFonts()]);
      setOverrides({ ...getPsdFontOverrides() });
    });
  }, []);

  const uploadFont = useCallback(
    (file: File, opts?: { label?: string; psdFontName?: string }) =>
      importUserFontFile(file, opts),
    []
  );

  const removeFont = useCallback(
    (id: StudioUserFontFamily) => deleteUserFont(id),
    []
  );

  return {
    userFonts,
    overrides,
    uploadFont,
    removeFont,
  };
}
