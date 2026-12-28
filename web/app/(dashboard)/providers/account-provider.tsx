"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { Account } from "@/lib/account";
import { getAccount } from "@/lib/api";

type AccountContextValue = {
  account: Account | null; // null until the saved account has loaded
  setAccount: (account: Account) => void;
};

const AccountContext = createContext<AccountContextValue | null>(null);

export function AccountProvider({ children }: { children: React.ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null);

  useEffect(() => {
    getAccount().then(setAccount);
  }, []);

  return (
    <AccountContext.Provider value={{ account, setAccount }}>
      {children}
    </AccountContext.Provider>
  );
}

export function useAccount(): AccountContextValue {
  const value = useContext(AccountContext);
  if (!value) throw new Error("useAccount must be used inside AccountProvider");
  return value;
}
