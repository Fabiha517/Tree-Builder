import Icon from './Icon.jsx';

// variant: "primary" (default) | "secondary" | "danger" | "ghost". Optional icon name.
const CLS = { primary: '', secondary: ' s', danger: ' d', ghost: ' g' };

export default function Button({ variant = 'primary', icon, className = '', children, ...props }) {
  return (
    <button type="button" className={'btn' + CLS[variant] + (className ? ' ' + className : '')} {...props}>
      {icon && <Icon name={icon} size={18} />}
      {children != null && children !== false && <span className="lbl">{children}</span>}
    </button>
  );
}
