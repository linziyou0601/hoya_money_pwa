import { User } from "firebase/auth";
import KeyboardData from "~/models/keyboard_data";

export default function () {
    return {
        useFirebaseUser: () => useState<User | null>("firebaseUser", () => null),
        useKeyboardData: () => useState<KeyboardData>("keyboardData", () => new KeyboardData())
    }
}