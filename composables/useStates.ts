import { User } from "firebase/auth";
import KeyboardData from "~/models/keyboard_data";
import AppDataBundle from "~/models/db/app_data_bundle";

export default function () {
    return {
        useFirebaseUser: () => useState<User | null>("firebaseUser", () => null),
        useKeyboardData: () => useState<KeyboardData>("keyboardData", () => new KeyboardData()),
        useAppDataBundle: () => useState<AppDataBundle>("appDataBundle", () => new AppDataBundle()),
    }
}