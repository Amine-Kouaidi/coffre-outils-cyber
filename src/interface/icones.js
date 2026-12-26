// Icônes Lucide (licence ISC), rangées dans le site au moment de la construction.
import i_layout_dashboard from "lucide-static/icons/layout-dashboard.svg";
import i_key_round from "lucide-static/icons/key-round.svg";
import i_link from "lucide-static/icons/link.svg";
import i_fingerprint from "lucide-static/icons/fingerprint.svg";
import i_file_lock_2 from "lucide-static/icons/file-lock-2.svg";
import i_image from "lucide-static/icons/image.svg";
import i_camera_off from "lucide-static/icons/camera-off.svg";
import i_qr_code from "lucide-static/icons/qr-code.svg";
import i_scroll_text from "lucide-static/icons/scroll-text.svg";
import i_braces from "lucide-static/icons/braces.svg";
import i_binary from "lucide-static/icons/binary.svg";
import i_flag from "lucide-static/icons/flag.svg";
import i_settings from "lucide-static/icons/settings.svg";
import i_search from "lucide-static/icons/search.svg";
import i_star from "lucide-static/icons/star.svg";
import i_arrow_left from "lucide-static/icons/arrow-left.svg";
import i_copy from "lucide-static/icons/copy.svg";
import i_check from "lucide-static/icons/check.svg";
import i_x from "lucide-static/icons/x.svg";
import i_menu from "lucide-static/icons/menu.svg";
import i_sun from "lucide-static/icons/sun.svg";
import i_moon from "lucide-static/icons/moon.svg";
import i_terminal from "lucide-static/icons/terminal.svg";
import i_download from "lucide-static/icons/download.svg";
import i_upload from "lucide-static/icons/upload.svg";
import i_eye from "lucide-static/icons/eye.svg";
import i_eye_off from "lucide-static/icons/eye-off.svg";
import i_triangle_alert from "lucide-static/icons/triangle-alert.svg";
import i_info from "lucide-static/icons/info.svg";
import i_shield_alert from "lucide-static/icons/shield-alert.svg";
import i_refresh_cw from "lucide-static/icons/refresh-cw.svg";
import i_play from "lucide-static/icons/play.svg";
import i_pause from "lucide-static/icons/pause.svg";
import i_chevron_right from "lucide-static/icons/chevron-right.svg";
import i_chevron_left from "lucide-static/icons/chevron-left.svg";
import i_lock from "lucide-static/icons/lock.svg";
import i_lock_open from "lucide-static/icons/lock-open.svg";
import i_lightbulb from "lucide-static/icons/lightbulb.svg";
import i_history from "lucide-static/icons/history.svg";
import i_map_pin from "lucide-static/icons/map-pin.svg";
import i_file from "lucide-static/icons/file.svg";
import i_trash_2 from "lucide-static/icons/trash-2.svg";
import i_shield_check from "lucide-static/icons/shield-check.svg";
import i_scan_search from "lucide-static/icons/scan-search.svg";
import i_skip_forward from "lucide-static/icons/skip-forward.svg";
import i_skip_back from "lucide-static/icons/skip-back.svg";
import i_rotate_ccw from "lucide-static/icons/rotate-ccw.svg";
import i_arrow_right from "lucide-static/icons/arrow-right.svg";
import i_trophy from "lucide-static/icons/trophy.svg";
import i_circle_help from "lucide-static/icons/circle-help.svg";
import i_clipboard_paste from "lucide-static/icons/clipboard-paste.svg";
import i_corner_down_left from "lucide-static/icons/corner-down-left.svg";
import i_circle_dot from "lucide-static/icons/circle-dot.svg";

const ICONES = {
  "layout-dashboard": i_layout_dashboard,
  "key-round": i_key_round,
  "link": i_link,
  "fingerprint": i_fingerprint,
  "file-lock-2": i_file_lock_2,
  "image": i_image,
  "camera-off": i_camera_off,
  "qr-code": i_qr_code,
  "scroll-text": i_scroll_text,
  "braces": i_braces,
  "binary": i_binary,
  "flag": i_flag,
  "settings": i_settings,
  "search": i_search,
  "star": i_star,
  "arrow-left": i_arrow_left,
  "copy": i_copy,
  "check": i_check,
  "x": i_x,
  "menu": i_menu,
  "sun": i_sun,
  "moon": i_moon,
  "terminal": i_terminal,
  "download": i_download,
  "upload": i_upload,
  "eye": i_eye,
  "eye-off": i_eye_off,
  "triangle-alert": i_triangle_alert,
  "info": i_info,
  "shield-alert": i_shield_alert,
  "refresh-cw": i_refresh_cw,
  "play": i_play,
  "pause": i_pause,
  "chevron-right": i_chevron_right,
  "chevron-left": i_chevron_left,
  "lock": i_lock,
  "lock-open": i_lock_open,
  "lightbulb": i_lightbulb,
  "history": i_history,
  "map-pin": i_map_pin,
  "file": i_file,
  "trash-2": i_trash_2,
  "shield-check": i_shield_check,
  "scan-search": i_scan_search,
  "skip-forward": i_skip_forward,
  "skip-back": i_skip_back,
  "rotate-ccw": i_rotate_ccw,
  "arrow-right": i_arrow_right,
  "trophy": i_trophy,
  "circle-help": i_circle_help,
  "clipboard-paste": i_clipboard_paste,
  "corner-down-left": i_corner_down_left,
  "circle-dot": i_circle_dot,
};
const pretes = new Map();
export function icone(nom, classe = "") {
  if (!pretes.has(nom)) {
    const svg = new DOMParser().parseFromString(ICONES[nom].replace(/<!--[\s\S]*?-->/g, ""), "image/svg+xml").documentElement;
    svg.setAttribute("aria-hidden", "true"); svg.setAttribute("focusable", "false"); svg.removeAttribute("class");
    pretes.set(nom, svg);
  }
  const s = document.importNode(pretes.get(nom), true);
  s.setAttribute("class", `icone ${classe}`.trim());
  return s;
}
