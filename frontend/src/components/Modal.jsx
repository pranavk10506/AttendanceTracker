import { X } from 'lucide-react';

export default function Modal({ isOpen, onClose, title, children, actions }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Overlay */}
      <div 
        className="absolute inset-0 bg-void/80 backdrop-blur-md" 
        onClick={onClose}
      />
      
      {/* Content */}
      <div className="card w-full max-w-lg bg-surface-raised border-border-strong shadow-2xl relative z-10 animate-in fade-in zoom-in duration-200">
        <div className="flex items-center justify-between p-6 border-b border-border-subtle">
          <h2 className="text-h2 text-fg-primary">{title}</h2>
          <button 
            onClick={onClose}
            className="text-fg-tertiary hover:text-fg-primary transition-colors p-2 hover:bg-surface rounded-lg"
          >
            <X size={20} />
          </button>
        </div>
        
        <div className="p-8">
          {children}
        </div>

        {actions && (
          <div className="flex items-center justify-end gap-3 p-6 border-t border-border-subtle bg-surface/50">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}
