import React from 'react';
import clsx from 'clsx';

const GlassCard = React.forwardRef(function GlassCard(
  { as: Tag = 'div', className, interactive = false, children, ...rest },
  ref,
) {
  return (
    <Tag
      ref={ref}
      className={clsx('vd-glass-card', interactive && 'vd-interactive', className)}
      {...rest}
    >
      {children}
    </Tag>
  );
});

export default GlassCard;
