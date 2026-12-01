/*
    Copyright 2025 Dixmit
    License AGPL-3.0 or later (https://www.gnu.org/licenses/agpl).
*/

import {Component, onMounted, signal, t, useProps} from "@odoo/owl";

export class Transfer extends Component {
    props = useProps({onTransfer: t.function(), close: t.function()});
    inputRef = signal.ref();
    value = signal("");

    setup() {
        onMounted(() => this.inputRef().focus());
    }
    onKeydown(ev) {
        if (ev.key === "Escape") {
            this.props.close();
        }
        if (ev.key === "Enter") {
            this.transfer();
        }
    }
    transfer() {
        this.props.onTransfer(this.value());
        this.props.close();
    }
}
Transfer.template = "voip_oca.Transfer";
