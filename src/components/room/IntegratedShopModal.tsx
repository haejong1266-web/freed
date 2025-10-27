
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import ShopModal from './ShopModal';
import DesignatedShopManagerModal from './DesignatedShopManagerModal';

interface IntegratedShopModalProps {
  roomId: string;
  participantId: string;
  room: any;
  participants?: any[];
  onClose: () => void;
  onPurchaseComplete: () => void;
  isAdmin?: boolean;
}

const IntegratedShopModal = ({
  roomId,
  participantId,
  room,
  participants = [],
  onClose,
  onPurchaseComplete,
  isAdmin = false,
}: IntegratedShopModalProps) => {
  const [activeTab, setActiveTab] = useState<'shop' | 'manage'>('shop');
  const [showDesignatedShopManager, setShowDesignatedShopManager] = useState(false);

  return (
    <>
      {activeTab === 'shop' && (
        <ShopModal
          roomId={roomId}
          participantId={participantId}
          room={room}
          participants={participants}
          onClose={onClose}
          onPurchaseComplete={onPurchaseComplete}
          isAdmin={isAdmin}
        />
      )}

      {showDesignatedShopManager && (
        <DesignatedShopManagerModal
          roomId={roomId}
          onClose={() => setShowDesignatedShopManager(false)}
        />
      )}
    </>
  );
};

export default IntegratedShopModal;
