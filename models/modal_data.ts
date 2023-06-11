import ActionItem from '~/models/action_item';
import ChoiceItem from '~/models/choice_item';

export default class ModalData {
    icon?: string[];
    title?: string;
    items?: ChoiceItem[];
    searches: string = '';
    showSearch: boolean = false;
    actions?: ActionItem[];

    onItemSelected: (item: ChoiceItem) => void = (_) => { };
    onModalClose?: () => void;

    filteredItems: () => ChoiceItem[] = () => {
        // items為空陣列時，不進行搜尋
        if (this.items === undefined || this.items.length === 0)
            return [];

        // searches為空字串時，不進行搜尋
        if (this.searches === '')
            return this.items;

        // 將searches字串以空白分隔，並轉為小寫
        // 搜尋items中的text及value，任一個有符合所有搜尋字串，即回傳true
        const searchList = this.searches.split(' ').map((search) => search.toLowerCase());
        return this.items.filter((item) =>
            [item.text?.toLowerCase() ?? '', item.value?.toLowerCase() ?? ''].some((value) => searchList.every((search) => value.includes(search)))
        );
    }

    withIcon: (icon?: string[]) => ModalData = (icon) => {
        this.icon = icon;
        return this;
    }

    withTitle: (title?: string) => ModalData = (title) => {
        this.title = title;
        return this;
    }

    withItems: (items?: ChoiceItem[]) => ModalData = (items) => {
        this.items = items;
        return this;
    }

    withSearches: (searches: string) => ModalData = (searches) => {
        this.searches = searches;
        return this;
    }

    withShowSearch: (showSearch: boolean) => ModalData = (showSearch) => {
        this.showSearch = showSearch;
        return this;
    }

    withActions: (actions?: ActionItem[]) => ModalData = (actions) => {
        this.actions = actions;
        return this;
    }

    withOnItemSelected: (onItemSelected: (item: ChoiceItem) => void) => ModalData = (onItemSelected) => {
        this.onItemSelected = onItemSelected;
        return this;
    }

    withOnModalClose: (onModalClose?: () => void) => ModalData = (onModalClose) => {
        this.onModalClose = onModalClose;
        return this;
    }

}