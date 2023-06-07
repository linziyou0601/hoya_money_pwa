export default class KeyboardData {
    showKeyboardModal: globalThis.Ref<boolean> = ref(false);
    amount: number = 0
    keybaordModalOffsetClass: ComputedRef<string> = computed(() => {
        return this.showKeyboardModal.value ? "keyboard-screen-offset" : "";
    });

    switchShowKeyboardModal: () => void = () => {
        this.showKeyboardModal.value = !this.showKeyboardModal.value;
        if (!this.showKeyboardModal.value) {
            this.initialize(0, (_) => {});
        }
    }

    submitCallback: (amount: number) => void = (amount) => {}

    setAmount: (amount: number) => void = (amount) => {
        this.amount = amount;
        this.submitCallback(amount);
        this.switchShowKeyboardModal();
    }

    initialize(amount: number, submitCallback: (amount: number) => void) {
        this.amount = amount;
        this.submitCallback = submitCallback;
    }
  }