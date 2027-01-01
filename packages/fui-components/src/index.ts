/** @abbottland/fui-components – public API */

// Icon renderer types (provider-agnostic; implementation comes from @abbottland/fui-icons)
export type { IconRenderer, IconProps } from './types/icons';
export {
  IconRendererProvider,
  useIconRenderer,
} from './components/DiagramViewer/IconRendererContext';

// AIContent
export {
  AIContent,
  type AIContentProps,
} from './components/AIContent/AIContent';

// Badge
export {
  Badge,
  type BadgeProps,
  type BadgeColor,
} from './components/Badge/Badge';

// CautionTape
export {
  CautionTape,
  type CautionTapeProps,
} from './components/CautionTape/CautionTape';

// EdgeDrawer
export {
  EdgeDrawer,
  type EdgeDrawerProps,
} from './components/EdgeDrawer/EdgeDrawer';

// EdgeSparkEffect
export {
  EdgeSparkEffect,
  type EdgeSparkEffectProps,
  SPARK_DURATION_MS,
} from './components/EdgeSparkEffect/EdgeSparkEffect';

// React Flow (peer: @xyflow/react)
export {
  BaseNode,
  type BaseNodeProps,
  type BaseNodeData,
  type BaseNodeType,
  type NodeColorScheme,
  type NodeProps,
} from './components/BaseNode/BaseNode';
export {
  DEFAULT_HANDLES,
  MIN_WIDTH,
  MIN_HEIGHT,
  type HandlePosition,
  type HandleType,
  type HandleConfig,
} from './components/BaseNode/BaseNode.constants';
export { BaseEdge, type BaseEdgeProps } from './components/BaseEdge/BaseEdge';
export { DefaultEdge } from './components/DefaultEdge/DefaultEdge';
export { EditableEdge } from './components/EditableEdge/EditableEdge';
export type { EditableEdgeColor } from './components/EditableEdge/EdgeLabelContent';
export {
  DefaultNode,
  type DefaultNodeData,
} from './components/DefaultNode/DefaultNode';
export {
  LabeledNode,
  type LabeledNodeData,
} from './components/LabeledNode/LabeledNode';
export { TextNode, type TextNodeData } from './components/TextNode/TextNode';
export {
  DiagramViewer,
  type DiagramViewerProps,
} from './components/DiagramViewer/DiagramViewer';
export {
  DiagramEditor,
  type DiagramEditorProps,
} from './components/DiagramEditor/DiagramEditor';

// Button
export {
  Button,
  type ButtonProps,
  type ButtonColor,
  type ButtonVariant,
  type ButtonSize,
} from './components/Button/Button';

// OutlinedButton
export {
  OutlinedButton,
  type OutlinedButtonProps,
} from './components/OutlinedButton/OutlinedButton';

// Card
export {
  Card,
  type CardProps,
  type CardColor,
  type CardSize,
} from './components/Card/Card';

// DataList
export {
  DataList,
  DataListRoot,
  DataListItem,
  DataListLabel,
  DataListValue,
  type DataListRootProps,
  type DataListItemProps,
  type DataListLabelProps,
  type DataListValueProps,
  type DataListColor,
  type DataListSize,
  type DataListOrientation,
  type DataListAlign,
  type DataListValueColor,
} from './components/DataList/DataList';

// DotGridBackground
export {
  DotGridBackground,
  type DotGridBackgroundColor,
  type DotGridBackgroundProps,
} from './components/DotGridBackground/DotGridBackground';

// HexagonalBackground
export {
  HexagonalBackground,
  type HexagonalBackgroundProps,
} from './components/HexagonalBackground/HexagonalBackground';

// HorizontalRule
export {
  HorizontalRule,
  type HorizontalRuleProps,
} from './components/HorizontalRule/HorizontalRule';

// Input
export { Input, type InputProps } from './components/Input/Input';
export { type InputColor } from './components/Input/types';

// MaskReveal
export {
  MaskReveal,
  type MaskRevealProps,
  type MaskRevealDirection,
} from './components/MaskReveal/MaskReveal';

// Select
export {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  type SelectProps,
  type SelectSize,
  type SelectTriggerProps,
  type SelectContentProps,
  type SelectItemProps,
} from './components/Select/Select';

// Combobox
export {
  Combobox,
  type ComboboxProps,
  type ComboboxOption,
  type ComboboxSize,
} from './components/Combobox/Combobox';

// DropdownMenu
export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  type DropdownMenuContentProps,
} from './components/DropdownMenu/DropdownMenu';
export {
  DropdownMenuItem,
  type DropdownMenuItemProps,
} from './components/DropdownMenu/DropdownMenuItem';

// Modal
export {
  Modal,
  ModalTrigger,
  ModalClose,
  ModalContent,
  type ModalContentProps,
  type ModalColor,
  ModalTitle,
  type ModalTitleProps,
  ModalDescription,
  type ModalDescriptionProps,
} from './components/Modal/Modal';

// NavBar
export { NavBar, type NavBarProps } from './components/NavBar/NavBar';

// NavItem
export { NavItem, type NavItemProps } from './components/NavItem/NavItem';

// ConnectedNav
export {
  ConnectedNav,
  type ConnectedNavProps,
  type ConnectedNavItem,
} from './components/ConnectedNav/ConnectedNav';

// Panel
export { Panel, type PanelProps } from './components/Panel/Panel';
export { type PanelColor } from './components/Panel/types';

// TransparentPanel
export {
  TransparentPanel,
  type TransparentPanelProps,
} from './components/TransparentPanel/TransparentPanel';
export { type TransparentPanelColor } from './components/TransparentPanel/types';

// Table
export {
  Table,
  TableHead,
  TableBody,
  TableRow,
  Th,
  Td,
  ScrollableTable,
  type TableProps,
  type TableHeadProps,
  type TableBodyProps,
  type TableRowProps,
  type ThProps,
  type TdProps,
  type TableColor,
  type TableSize,
  type ScrollableTableProps,
} from './components/Table/Table';

// HexagonButton & TiledHexagons
export {
  HexagonButton,
  type HexagonButtonProps,
  type HexOrientation,
  type HexStatus,
} from './components/HexagonButton/HexagonButton';
export {
  TiledHexagons,
  type TiledHexagonsProps,
  type TiledHexagonTile,
} from './components/TiledHexagons/TiledHexagons';
export {
  HexagonCluster,
  type HexagonClusterProps,
  type HexagonClusterTile,
} from './components/HexagonCluster/HexagonCluster';

// Comparator
export {
  Comparator,
  type ComparatorProps,
  type ComparatorColor,
} from './components/Comparator/Comparator';

// SegmentedProgressBar
export {
  SegmentedProgressBar,
  type SegmentedProgressBarProps,
} from './components/SegmentedProgressBar/SegmentedProgressBar';

// ProgressBar
export {
  ProgressBar,
  type ProgressBarProps,
  type ProgressBarColor,
} from './components/ProgressBar/ProgressBar';

// RadialGauge
export {
  RadialGauge,
  type RadialGaugeProps,
  type RadialGaugeColor,
} from './components/RadialGauge/RadialGauge';

// Scrollbar
export {
  Scrollbar,
  type ScrollbarProps,
} from './components/Scrollbar/Scrollbar';

// ListItem
export { ListItem, type ListItemProps } from './components/ListItem/ListItem';
export {
  ListItemButton,
  type ListItemButtonProps,
  type ListItemButtonColor,
} from './components/ListItemButton/ListItemButton';

// StatusIndicator
export {
  StatusIndicator,
  type StatusIndicatorProps,
  type StatusIndicatorColor,
} from './components/StatusIndicator/StatusIndicator';

// Tooltip
export { Tooltip, type TooltipProps } from './components/Tooltip/Tooltip';

// ChevronToggle
export {
  ChevronToggle,
  type ChevronToggleProps,
} from './components/ChevronToggle/ChevronToggle';

// Switch
export { Switch, type SwitchProps } from './components/Switch/Switch';

// Tabs
export {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  type TabsProps,
  type TabsListProps,
  type TabsTriggerProps,
  type TabsContentProps,
} from './components/Tabs/Tabs';

// Typography
export {
  Typography,
  type TypographyProps,
  type TypographyVariant,
  type TypographyComponent,
} from './components/Typography/Typography';

// Utils & tokens
export { extendedTwMerge } from './utils/extendTwMerge';
export {
  neutral,
  primary,
  secondary,
  accentPurple,
  accentFalcon,
  success,
  warning,
  error,
  brandColors,
  gradient,
  type ColorShade,
} from './tokens';
export {
  Timeline,
  type TimelineColor,
  type TimelineRootProps,
  type TimelineGroupProps,
  type TimelineItemProps,
} from './components/Timeline/Timeline';
