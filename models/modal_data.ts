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
    onNullItemSelected?: () => void;
    onModalClose?: () => void;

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

    withOnNullItemSelected: (onNullItemSelected: () => void) => ModalData = (onNullItemSelected) => {
        this.onNullItemSelected = onNullItemSelected;
        return this;
    }

    withOnModalClose: (onModalClose?: () => void) => ModalData = (onModalClose) => {
        this.onModalClose = onModalClose;
        return this;
    }

}