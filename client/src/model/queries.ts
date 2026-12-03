const PUBLICATION_FIELDS = `id title type issn publisher category periodicity issuesPerMonth pricePerMonth description active`;

export const Q = {
  login: `mutation($email: String!, $password: String!) {
    login(email: $email, password: $password) { token user { id email name role } }
  }`,
  register: `mutation($email: String!, $password: String!, $name: String!) {
    register(email: $email, password: $password, name: $name) { token user { id email name role } }
  }`,
  me: `query { me { id email name role } }`,
  catalog: `query($filter: PublicationFilter) {
    publications(filter: $filter) { ${PUBLICATION_FIELDS} }
    categories
  }`,
  publication: `query($id: ID!) { publication(id: $id) { ${PUBLICATION_FIELDS} } }`,
  quote: `query($publicationId: ID!, $months: Int!, $deliveryType: DeliveryType!) {
    quote(publicationId: $publicationId, months: $months, deliveryType: $deliveryType) {
      basePrice deliveryFactor discountPercent total
    }
  }`,
  createSubscription: `mutation($input: SubscriptionInput!) { createSubscription(input: $input) { id status totalPrice } }`,
  cancelSubscription: `mutation($id: ID!) { cancelSubscription(id: $id) { id status } }`,
  pay: `mutation($subscriptionId: ID!, $cardNumber: String!) {
    paySubscription(subscriptionId: $subscriptionId, cardNumber: $cardNumber) { id status failureReason amount }
  }`,
  mySubscriptions: `query {
    mySubscriptions {
      id publicationTitle startDate endDate months deliveryType deliveryAddress status totalPrice createdAt
      publication { id title type periodicity publisher }
      issues { number date }
      payments { id amount status cardLast4 failureReason createdAt }
    }
  }`,
  admin: `query {
    publications(filter: { includeInactive: true }) { ${PUBLICATION_FIELDS} }
    allSubscriptions {
      id publicationTitle startDate endDate months deliveryType deliveryAddress status totalPrice createdAt
      publication { id title type periodicity publisher }
      issues { number date }
      payments { id amount status cardLast4 failureReason createdAt }
    }
  }`,
  createPublication: `mutation($input: PublicationInput!) { createPublication(input: $input) { id } }`,
  setActive: `mutation($id: ID!, $active: Boolean!) { setPublicationActive(id: $id, active: $active) { id active } }`,
};
