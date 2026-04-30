"use client";

/**
 * iconsax-react v0.0.8 sets `color`, `size`, and `variant` via React's
 * `defaultProps` on function components — which React 19 silently ignores.
 * Without those defaults the SVG paths receive `stroke={undefined}` and the
 * icon renders blank. This module re-exports every iconsax icon used in the
 * project wrapped in a forwardRef that applies the defaults explicitly.
 *
 * Use it as a drop-in replacement: `from "@/lib/iconsax"` instead of
 * `from "iconsax-react"`.
 */

import {
  Activity as _Activity,
  Add as _Add,
  AddCircle as _AddCircle,
  ArrowDown2 as _ArrowDown2,
  ArrowLeft as _ArrowLeft,
  ArrowLeft2 as _ArrowLeft2,
  ArrowRight as _ArrowRight,
  ArrowRight2 as _ArrowRight2,
  Award as _Award,
  Briefcase as _Briefcase,
  Building as _Building,
  Calendar2 as _Calendar2,
  Call as _Call,
  Camera as _Camera,
  Car as _Car,
  Card as _Card,
  ClipboardTick as _ClipboardTick,
  DocumentText as _DocumentText,
  DocumentUpload as _DocumentUpload,
  Edit as _Edit,
  Edit2 as _Edit2,
  Element4 as _Element4,
  ExportCircle as _ExportCircle,
  Eye as _Eye,
  EyeSlash as _EyeSlash,
  Facebook as _Facebook,
  Flash as _Flash,
  HambergerMenu as _HambergerMenu,
  Heart as _Heart,
  InfoCircle as _InfoCircle,
  Instagram as _Instagram,
  Lock as _Lock,
  MagicStar as _MagicStar,
  Message as _Message,
  MessageQuestion as _MessageQuestion,
  Minus as _Minus,
  MinusCirlce as _MinusCirlce,
  Monitor as _Monitor,
  More as _More,
  Music as _Music,
  Notification as _Notification,
  Paperclip as _Paperclip,
  Profile2User as _Profile2User,
  ProfileCircle as _ProfileCircle,
  Refresh2 as _Refresh2,
  SearchNormal as _SearchNormal,
  Send2 as _Send2,
  Setting4 as _Setting4,
  ShieldTick as _ShieldTick,
  ShoppingBag as _ShoppingBag,
  ShoppingCart as _ShoppingCart,
  Sms as _Sms,
  Star as _Star,
  Status as _Status,
  TaskSquare as _TaskSquare,
  TickCircle as _TickCircle,
  TickSquare as _TickSquare,
  Trash as _Trash,
  User as _User,
  UserRemove as _UserRemove,
  Wallet as _Wallet,
  Warning2 as _Warning2,
  Youtube as _Youtube,
} from "iconsax-react";
import { forwardRef, type ComponentType, type SVGProps } from "react";

type IconVariant = "Linear" | "Bold" | "Broken" | "Bulk" | "Outline" | "TwoTone";

export type IconProps = Omit<SVGProps<SVGSVGElement>, "color" | "ref"> & {
  variant?: IconVariant;
  color?: string;
  size?: string | number;
  strokeWidth?: string | number;
};

function withDefaults(displayName: string, Icon: ComponentType<IconProps>) {
  const Wrapped = forwardRef<SVGSVGElement, IconProps>(function WrappedIcon(props, ref) {
    const { variant = "Linear", color = "currentColor", size = 24, ...rest } = props;
    const Component = Icon as unknown as ComponentType<
      IconProps & { ref?: React.Ref<SVGSVGElement> }
    >;
    return <Component ref={ref} variant={variant} color={color} size={size} {...rest} />;
  });
  Wrapped.displayName = displayName;
  return Wrapped;
}

export const Activity = withDefaults("Activity", _Activity as ComponentType<IconProps>);
export const Add = withDefaults("Add", _Add as ComponentType<IconProps>);
export const AddCircle = withDefaults("AddCircle", _AddCircle as ComponentType<IconProps>);
export const ArrowDown2 = withDefaults("ArrowDown2", _ArrowDown2 as ComponentType<IconProps>);
export const ArrowLeft = withDefaults("ArrowLeft", _ArrowLeft as ComponentType<IconProps>);
export const ArrowLeft2 = withDefaults("ArrowLeft2", _ArrowLeft2 as ComponentType<IconProps>);
export const ArrowRight = withDefaults("ArrowRight", _ArrowRight as ComponentType<IconProps>);
export const ArrowRight2 = withDefaults("ArrowRight2", _ArrowRight2 as ComponentType<IconProps>);
export const Award = withDefaults("Award", _Award as ComponentType<IconProps>);
export const Briefcase = withDefaults("Briefcase", _Briefcase as ComponentType<IconProps>);
export const Building = withDefaults("Building", _Building as ComponentType<IconProps>);
export const Calendar2 = withDefaults("Calendar2", _Calendar2 as ComponentType<IconProps>);
export const Call = withDefaults("Call", _Call as ComponentType<IconProps>);
export const Camera = withDefaults("Camera", _Camera as ComponentType<IconProps>);
export const Car = withDefaults("Car", _Car as ComponentType<IconProps>);
export const Card = withDefaults("Card", _Card as ComponentType<IconProps>);
export const ClipboardTick = withDefaults("ClipboardTick", _ClipboardTick as ComponentType<IconProps>);
export const DocumentText = withDefaults("DocumentText", _DocumentText as ComponentType<IconProps>);
export const DocumentUpload = withDefaults("DocumentUpload", _DocumentUpload as ComponentType<IconProps>);
export const Edit = withDefaults("Edit", _Edit as ComponentType<IconProps>);
export const Edit2 = withDefaults("Edit2", _Edit2 as ComponentType<IconProps>);
export const Element4 = withDefaults("Element4", _Element4 as ComponentType<IconProps>);
export const ExportCircle = withDefaults("ExportCircle", _ExportCircle as ComponentType<IconProps>);
export const Eye = withDefaults("Eye", _Eye as ComponentType<IconProps>);
export const EyeSlash = withDefaults("EyeSlash", _EyeSlash as ComponentType<IconProps>);
export const Facebook = withDefaults("Facebook", _Facebook as ComponentType<IconProps>);
export const Flash = withDefaults("Flash", _Flash as ComponentType<IconProps>);
export const HambergerMenu = withDefaults("HambergerMenu", _HambergerMenu as ComponentType<IconProps>);
export const Heart = withDefaults("Heart", _Heart as ComponentType<IconProps>);
export const InfoCircle = withDefaults("InfoCircle", _InfoCircle as ComponentType<IconProps>);
export const Instagram = withDefaults("Instagram", _Instagram as ComponentType<IconProps>);
export const Lock = withDefaults("Lock", _Lock as ComponentType<IconProps>);
export const MagicStar = withDefaults("MagicStar", _MagicStar as ComponentType<IconProps>);
export const Message = withDefaults("Message", _Message as ComponentType<IconProps>);
export const MessageQuestion = withDefaults("MessageQuestion", _MessageQuestion as ComponentType<IconProps>);
export const Minus = withDefaults("Minus", _Minus as ComponentType<IconProps>);
export const MinusCirlce = withDefaults("MinusCirlce", _MinusCirlce as ComponentType<IconProps>);
export const Monitor = withDefaults("Monitor", _Monitor as ComponentType<IconProps>);
export const More = withDefaults("More", _More as ComponentType<IconProps>);
export const Music = withDefaults("Music", _Music as ComponentType<IconProps>);
export const Notification = withDefaults("Notification", _Notification as ComponentType<IconProps>);
export const Paperclip = withDefaults("Paperclip", _Paperclip as ComponentType<IconProps>);
export const Profile2User = withDefaults("Profile2User", _Profile2User as ComponentType<IconProps>);
export const ProfileCircle = withDefaults("ProfileCircle", _ProfileCircle as ComponentType<IconProps>);
export const Refresh2 = withDefaults("Refresh2", _Refresh2 as ComponentType<IconProps>);
export const SearchNormal = withDefaults("SearchNormal", _SearchNormal as ComponentType<IconProps>);
export const Send2 = withDefaults("Send2", _Send2 as ComponentType<IconProps>);
export const Setting4 = withDefaults("Setting4", _Setting4 as ComponentType<IconProps>);
export const ShieldTick = withDefaults("ShieldTick", _ShieldTick as ComponentType<IconProps>);
export const ShoppingBag = withDefaults("ShoppingBag", _ShoppingBag as ComponentType<IconProps>);
export const ShoppingCart = withDefaults("ShoppingCart", _ShoppingCart as ComponentType<IconProps>);
export const Sms = withDefaults("Sms", _Sms as ComponentType<IconProps>);
export const Star = withDefaults("Star", _Star as ComponentType<IconProps>);
export const Status = withDefaults("Status", _Status as ComponentType<IconProps>);
export const TaskSquare = withDefaults("TaskSquare", _TaskSquare as ComponentType<IconProps>);
export const TickCircle = withDefaults("TickCircle", _TickCircle as ComponentType<IconProps>);
export const TickSquare = withDefaults("TickSquare", _TickSquare as ComponentType<IconProps>);
export const Trash = withDefaults("Trash", _Trash as ComponentType<IconProps>);
export const User = withDefaults("User", _User as ComponentType<IconProps>);
export const UserRemove = withDefaults("UserRemove", _UserRemove as ComponentType<IconProps>);
export const Wallet = withDefaults("Wallet", _Wallet as ComponentType<IconProps>);
export const Warning2 = withDefaults("Warning2", _Warning2 as ComponentType<IconProps>);
export const Youtube = withDefaults("Youtube", _Youtube as ComponentType<IconProps>);
