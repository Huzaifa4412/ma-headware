import {collection} from './collection.js';
import {product} from './product.js';
import {storeSettings} from './storeSettings.js';
import {blockContent} from './objects/blockContent.js';
import {discount} from './objects/discount.js';
import {paymentAccount} from './objects/paymentAccount.js';
import {promotion} from './objects/promotion.js';
import {seo} from './objects/seo.js';
import {shippingAndReturns} from './objects/shippingAndReturns.js';
import {sizeAndFit} from './objects/sizeAndFit.js';
import {specificationItem} from './objects/specificationItem.js';
import {urgency} from './objects/urgency.js';

export const schemaTypes = [
  collection,
  product,
  storeSettings,
  paymentAccount,
  specificationItem,
  sizeAndFit,
  shippingAndReturns,
  urgency,
  discount,
  promotion,
  seo,
  blockContent,
];
