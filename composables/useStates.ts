import { User } from "firebase/auth";
import KeyboardData from "~/models/keyboard_data";
import DB from "~/models/db/db";

export default function () {
    return {
        useFirebaseUser: () => useState<User | null>("firebaseUser", () => null),
        useKeyboardData: () => useState<KeyboardData>("keyboardData", () => new KeyboardData()),
        useDb: () => useState<DB>("db", () => new DB()),
        usePathTo: () => useState<string>("pathTo", () => "/"),
    }
}