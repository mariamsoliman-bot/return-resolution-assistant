# Synthetic tool contracts
lookup(order_id, return_id): return only matching return, carrier, seller update, seller conversation, payment and support records. Distinguish missing records from failed reads.
date_calculator(event_date, working_days): deterministic calendar calculation using the prototype policy and fixed reference date.
contact_seller(return_id, draft): application-only simulation. Recheck eligibility, relevant seller conversation and open support case. Send once after explicit customer confirmation. An order conversation does not open a support case.
contact_customer_service(return_id, draft): application-only simulation. Show an editable draft with sourced context; send only after confirmation. Reuse an appropriate open case, or create one if allowed. Prevent duplicates and block on lookup error. An urgent or explicitly chosen direct support path does not require seller contact.
view_seller_conversation and view_existing_case: read-only simulated navigation. No model access to write tools. Reset scenario state between evaluative runs.
