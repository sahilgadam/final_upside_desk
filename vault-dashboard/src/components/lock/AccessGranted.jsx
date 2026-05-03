import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const AccessGranted = ({ visible }) => (
  <AnimatePresence>
    {visible && (
      <motion.div
        className="vd-access-granted-overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.4 }}
      >
        ACCESS&nbsp;GRANTED
      </motion.div>
    )}
  </AnimatePresence>
);

export default AccessGranted;
