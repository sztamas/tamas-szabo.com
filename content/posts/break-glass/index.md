+++
title = "Break-glass access: don't get locked out of AWS"
date = 2026-12-08
draft = false
tags = ["AWS", "security", "IAM"]
images = ["fire-alarm-break-glass-tight.jpg"]
ShowToc = true
summary = "A misconfiguration or an outage can lock you out of every AWS account at once. What break-glass access is, the principles behind doing it well, and how I set it up for a small AWS organization."
+++

Imagine having a solid AWS setup that follows best practices, and still getting locked out of your own accounts.

On 15 November 2026, IAM Identity Center had [a few-hour outage](https://health.aws.amazon.com/health/status?eventID=arn:aws:health:us-east-1::event/MULTIPLE_SERVICES/AWS_MULTIPLE_SERVICES_OPERATIONAL_ISSUE/AWS_MULTIPLE_SERVICES_OPERATIONAL_ISSUE_7EB95_9ACD11D39CE) in `us-east-1`, a reminder that it can happen at any time. AWS's own status update put it bluntly:

> There are no workarounds for impacted customers.

When even AWS has no workaround, make sure you have another way to get in.

More likely than an outage, though, is a mistake of my own: a wrong permission set, a misconfigured identity source, or a Terraform apply that removes my account assignment.

Both should be very rare, but let's spare ourselves the frustration and embarrassment of being locked out of our own AWS accounts.

AWS has [guidance](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/ag.sad.5-implement-break-glass-procedures.html) for exactly this, but it's easy to shrug, leave it as a TODO that stays open forever, and still feel confident about your AWS setup.

## The starting point

Here's what I'm assuming:

- A [multi-account AWS Organization](https://docs.aws.amazon.com/whitepapers/latest/organizing-your-aws-environment/organizing-your-aws-environment.html)
- A centralized identity provider, such as IAM Identity Center

A multi-account organization is worth having even for a small company, but that's a topic for another post.

For my own company (of one 🙂), I consolidated all my older accounts into a new Control Tower environment, imported everything into Terraform, and replaced IAM users with IAM Identity Center along the way. Apart from break-glass, there are no IAM users or access keys left, and deploys use OIDC, so there's not a single long-lived key in the whole organization.

Your setup may differ, but what matters here is that you use a [centralized identity provider](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec02-bp04.html), not IAM users in your accounts. One place to manage users and permissions, one place where everyone signs in, and no long-lived keys living on people's laptops.

## What is break-glass access?

{{< figure src="fire-alarm-break-glass-tight.jpg" alt="Old street fire alarm box: Fire alarm. Break glass. Pull hook down once and let go." caption="Photo: John Pilge, CC0, via Wikimedia Commons" link="https://commons.wikimedia.org/wiki/File:Fire_alarm.jpg" >}}

The name comes from manual fire alarms: a small box on the wall with a pane of glass you have to break before you can pull the alarm. The glass stops anyone setting it off by accident, and breaking it is loud and obvious.

In an AWS organization that uses Identity Center, **break-glass access** means a few dedicated IAM users that give you another way to sign in when Identity Center is unavailable.

The fire alarm maps onto a few principles for doing it well:

- **Not for daily use.** A fire alarm hangs in plain sight, within anyone's reach, but the glass deters daily use. Break-glass access is only for real emergencies.
- **Every use gets noticed.** Breaking the glass is loud. Every sign-in, and any new credentials, trigger an alert.
- **Independent of the normal way in.** A fire alarm works in a power cut. Break-glass access can't depend on Identity Center or your identity provider.
- **It adds as little risk as possible.** A fire alarm on the wall doesn't make the building any less safe. A spare way into your AWS accounts does, so keep it as narrow as you can. Don't use the root user for it: policies can't limit root, so it stays the last resort.
- **It's documented.** The alarm box has the instructions printed on it. Write down how to use break-glass access, where the credentials are and who to tell.
- **It gets tested.** Fire alarms are inspected regularly. Treat break-glass like a disaster recovery procedure and test it on a schedule.

## How to set it up

Larger organizations should have at least two break-glass users, so the bus factor is more than one. For an organization of one, a second user would just be me again, so the lone wolf lives with a single user.

{{< figure src="break-glass-two-doors.svg" alt="Two independent ways in: normal access goes from the identity provider through IAM Identity Center to roles in the member accounts; emergency access goes from an IAM sign-in to the break-glass user in the management account, which assumes AWSControlTowerExecution in the member accounts." >}}

Mine is called `break-glass` and lives in the management account. Here's how it lines up with each principle.

### Not for daily use

Day to day, everything goes through Identity Center, and break-glass is never used for routine admin, even when it would be convenient. It's only for a real emergency.

### Every use gets noticed

Every console sign-in as `break-glass`, successful or not, [sends me an email and an SMS](https://github.com/sztamas/codazo-foundations/blob/d1d99b7477d0fbf8a2b9638dca87e36bcc3cf74c/modules/signin-alert/main.tf), whichever region it comes through.

{{< figure src="break-glass-alarm.svg" alt="Sign-in events from us-east-1, us-west-2 and every other enabled region each go to a forwarding rule, which sends them to one event bus in a central region; matching events go to an SNS topic, which sends an alert email and an SMS." >}}

Creating an IAM user or an access key, or creating or changing a console password, in the management account also sends me an alert.

Two things that weren't obvious:

- **Sign-in events don't land in one region.** Console sign-ins are logged in different regions depending on the endpoint used, so an alert that only listens in your home region can miss them. [An EventBridge rule in every enabled region](https://github.com/sztamas/codazo-foundations/blob/d1d99b7477d0fbf8a2b9638dca87e36bcc3cf74c/modules/signin-alert/forwarder.tf) forwards sign-in events to a central event bus. These events only reach EventBridge while a CloudTrail trail is logging, so the alert depends on the trail too.
- **Anyone can click unsubscribe.** An email subscription to an SNS topic comes with an unsubscribe link in every message, which would quietly switch off the one alert meant to catch an intruder. Mine was confirmed with `--authenticate-on-unsubscribe true`, so unsubscribing requires AWS credentials ([the exact command](https://github.com/sztamas/codazo-foundations/blob/d1d99b7477d0fbf8a2b9638dca87e36bcc3cf74c/docs/operations.md#break-glass-alert-subscription)).

### Independent of the normal way in

IAM and STS don't depend on Identity Center, so the user can still sign in and switch roles when Identity Center can't. From the management account it can switch into any member account through the `AWSControlTowerExecution` role that Control Tower already puts there.

### It adds as little risk as possible

- **Console only.** It has no access keys, and a policy stops it from creating any for itself.
- **Administrator, but only with MFA.** It has `AdministratorAccess`, and an [explicit deny on everything when the session has no MFA](https://github.com/sztamas/codazo-foundations/blob/d1d99b7477d0fbf8a2b9638dca87e36bcc3cf74c/identity/break_glass.tf#L18-L43). A leaked password on its own can do nothing.
- **A YubiKey, with a backup.** MFA is a YubiKey, plus a passkey on my phone as a backup.
- **Credentials set by hand.** Terraform manages the user and its policies, but the password and MFA devices were set in the console, so they never end up in Terraform state. The password lives in my password manager.

Narrower permissions would be better, and in a more complex setup they'd be worth the extra work. For my setup, though, I was pragmatic and went with `AdministratorAccess`.

But that makes these guards only speed bumps: `break-glass` can remove a policy from itself, and since service control policies don't apply to the management account, it could create a new IAM user with keys. That's why the alerts matter more than the guards: the sign-in alert fires first, so nobody can use `break-glass` for any of that, or to switch off the alarm, without me knowing they've signed in.

### It's documented

The procedure is in the repo's [runbook](https://github.com/sztamas/codazo-foundations/blob/d1d99b7477d0fbf8a2b9638dca87e36bcc3cf74c/docs/operations.md#using-break-glass): where the credentials are, how to sign in, what to do afterwards, and what an unexpected alert means. It lives outside AWS, so it's there even when I can't get in.

### It gets tested

An emergency path nobody has tried isn't a plan. The same best practice applies as for disaster recovery: a backup procedure is only good if it gets tested regularly.

To make sure that actually happens, [an EventBridge Scheduler schedule](https://github.com/sztamas/codazo-foundations/blob/d1d99b7477d0fbf8a2b9638dca87e36bcc3cf74c/identity/alerts.tf#L74-L92) sends me a reminder twice a year, on 1 May and 1 November. I then sign in as `break-glass` and switch into a member account. The sign-in also tests the alert: if the email or the SMS doesn't arrive, that's a finding too.

## Why not something fancier?

AWS offers a few options for surviving an Identity Center outage: [replicate Identity Center to other regions](https://docs.aws.amazon.com/singlesignon/latest/userguide/multi-region-iam-identity-center.html), federate your identity provider directly into each account, or keep break-glass access. For me, the first two are overkill, and AWS itself [recommends break-glass access](https://docs.aws.amazon.com/singlesignon/latest/userguide/resiliency-regional-behavior.html) even when you've implemented them.

This setup is also deliberately simpler than what a company with several administrators would need, such as immutable logs and dual control. At my size, every extra part is just one more thing to maintain and test.

The whole setup is public in [codazo-foundations](https://github.com/sztamas/codazo-foundations); break-glass and its alerts are in [`identity/`](https://github.com/sztamas/codazo-foundations/tree/main/identity).

With this in place, an Identity Center outage, or my own mistake, is an inconvenience rather than a lockout.

## References

- [Organizing Your AWS Environment Using Multiple Accounts](https://docs.aws.amazon.com/whitepapers/latest/organizing-your-aws-environment/organizing-your-aws-environment.html) (AWS whitepaper)
- [SEC02-BP04 Rely on a centralized identity provider](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec02-bp04.html)
- [\[AG.SAD.5\] Implement break-glass procedures](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/ag.sad.5-implement-break-glass-procedures.html)
- [SEC03-BP03 Establish emergency access process](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/sec_permissions_emergency_process.html)
- [The Register on the 15 November 2026 outage](https://www.theregister.com/columnists/2026/11/21/aws-got-hit-by-an-outage-too-heres-why-you-didnt-hear-about-it/5311511)
