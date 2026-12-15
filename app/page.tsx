import ClubHub from "./clubhub";
import {stateFor} from "../lib/store";
export const dynamic="force-dynamic";
export default async function Home(){return <ClubHub initial={await stateFor(null)}/>}
