import type {Metadata} from "next";
import "./globals.css";
import Theme from "./theme";
export const metadata:Metadata={title:"CLUBHUB · Мектеп ийримдери / Школьные кружки",description:"Школьные кружки, расписание и заявки. Мектеп ийримдери, жадыбал жана өтүнмөлөр.",icons:{icon:"/favicon.svg"}};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="ru" suppressHydrationWarning><body><Theme>{children}</Theme></body></html>}
