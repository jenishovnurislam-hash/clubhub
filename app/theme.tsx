"use client";
import {ThemeProvider} from "next-themes";
export default function Theme({children}:{children:React.ReactNode}){
  return <ThemeProvider attribute="data-theme" storageKey="clubhub-theme" enableSystem defaultTheme="system">{children}</ThemeProvider>;
}
